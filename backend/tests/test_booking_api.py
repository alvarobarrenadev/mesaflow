"""004: API contracts, idempotency, configuration guards, permissions and abuse."""

import uuid

import pytest
from django.core.management import call_command
from django.db import OperationalError

from apps.bookings import services
from apps.bookings.models import Booking, IdempotencyRecord
from apps.core.models import RateLimitBucket
from apps.restaurant.models import Closure, Table

from .conftest import booking_data, csrf, login, send

pytestmark = [pytest.mark.django_db, pytest.mark.usefixtures("frozen")]

PUBLIC = "/api/public/bookings/"
STAFF = "/api/bookings/"


def new(client, path=PUBLIC, key=None, **overrides):
    return send(client, "post", path, booking_data(**overrides), key=key or uuid.uuid4())


# --- Public contract and privacy (T17) ----------------------------------------------


def test_public_booking_returns_minimal_data(api, make_table):
    make_table()
    response = new(api)
    assert response.status_code == 201
    body = response.json()
    assert body.pop("reference").startswith("RES-")
    assert body == {
        "date": "2027-01-12",
        "time": "14:00",
        "end_time": "15:30",
        "guests": 2,
        "status": "CONFIRMED",
    }
    assert "no-store" in response["Cache-Control"]
    booking = Booking.objects.get()
    assert (booking.origin, booking.created_by) == ("ONLINE", None)


def test_public_availability_hides_tables(api, make_table):
    make_table()
    body = api.get("/api/public/availability/?date=2027-01-12&guests=2").json()
    assert body["duration_minutes"] == 90 and body["day_closed"] is False
    assert body["slots"][0] == {
        "time": "13:00",
        "end_time": "14:30",
        "service": "LUNCH",
        "available": True,
    }
    assert "table" not in str(body)


@pytest.mark.parametrize("field,value", [("table_id", 1), ("status", "PENDING"), ("origin", "x")])
def test_public_rejects_internal_fields(api, make_table, field, value):
    make_table()
    response = new(api, **{field: value})
    assert response.status_code == 400 and field in response.json()["fields"]
    assert not Booking.objects.exists()


def test_anonymous_has_no_access_to_private_endpoints(api, make_table):
    table = make_table()
    reference = new(api).json()["reference"]
    pk = Booking.objects.get().pk
    for path in (f"{STAFF}{pk}/", "/api/tables/", "/api/hours/", "/api/closures/"):
        response = api.get(path)
        assert response.status_code == 403
        assert response.json()["code"] == "not_authenticated"
    assert api.get(f"{STAFF}{reference}/").status_code == 404
    assert send(api, "post", f"{STAFF}{pk}/cancel/", {"version": 1}).status_code == 403
    assert send(api, "patch", f"/api/tables/{table.id}/", {"capacity": 4}).status_code == 403
    assert Booking.objects.get().status == "CONFIRMED"


# --- CSRF and idempotency (T02, T13) ------------------------------------------------


def test_public_booking_requires_csrf(api, make_table):
    make_table()
    headers = {"Idempotency-Key": str(uuid.uuid4())}
    response = api.post(PUBLIC, booking_data(), format="json", headers=headers)
    assert (response.status_code, response.json()["code"]) == (403, "csrf_failed")
    assert not Booking.objects.exists()


def test_public_idempotent_replay(api, make_table):
    make_table("M01"), make_table("M02")
    key = uuid.uuid4()
    first = new(api, key=key)
    replay = new(api, key=key, customer_name="  Persona Demo ")
    assert (first.status_code, replay.status_code) == (201, 200)
    assert replay.json() == {**first.json(), "replayed": True, "current_status": "CONFIRMED"}
    mismatch = new(api, key=key, customer_name="Otra")
    assert (mismatch.status_code, mismatch.json()["code"]) == (409, "idempotency_conflict")
    assert Booking.objects.count() == 1
    stored = str(IdempotencyRecord.objects.values().get())
    assert "Persona" not in stored and "demo@" not in stored


def test_replay_reports_current_status(api, make_table):
    make_table()
    key = uuid.uuid4()
    new(api, key=key)
    services.transition_booking(Booking.objects.get().pk, 1, "cancel")
    body = new(api, key=key).json()
    assert (body["status"], body["current_status"]) == ("CONFIRMED", "CANCELLED")


def test_failed_attempt_does_not_consume_the_key(api, make_table):
    key = uuid.uuid4()
    assert new(api, key=key).status_code == 409
    make_table()
    assert new(api, key=key).status_code == 201


@pytest.mark.parametrize("key", [None, "no-es-uuid"])
def test_idempotency_key_is_mandatory(api, make_table, key):
    make_table()
    assert send(api, "post", PUBLIC, booking_data(), key=key).status_code == 400


# --- Staff contract -----------------------------------------------------------------


def test_staff_lifecycle(staff_client, staff_user, make_table):
    table = make_table()
    query = "/api/availability/?date=2027-01-12&guests=2"
    slot = staff_client.get(query).json()["slots"][0]
    assert slot["available_tables"] == [
        {"id": table.id, "code": "M01", "capacity": 2, "zone": "INTERIOR"}
    ]
    response = new(staff_client, STAFF, table_id=table.id, status="PENDING")
    assert response.status_code == 201
    body = response.json()
    assert body["start_at"] == "2027-01-12T14:00:00+01:00"
    assert (body["origin"], body["status"], body["version"]) == ("MANUAL", "PENDING", 1)
    assert set(body["allowed_actions"]) == {"confirm", "cancel", "edit", "reschedule"}
    assert Booking.objects.get().created_by == staff_user

    path = f"{STAFF}{body['id']}/"
    edited = send(staff_client, "patch", path, {"version": 1, "time": "14:30"}).json()
    assert (edited["start_at"], edited["version"]) == ("2027-01-12T14:30:00+01:00", 2)
    confirmed = send(staff_client, "post", f"{path}confirm/", {"version": 2}).json()
    assert confirmed["status"] == "CONFIRMED"
    stale = send(staff_client, "post", f"{path}cancel/", {"version": 2})
    assert (stale.status_code, stale.json()["code"]) == (409, "stale_version")
    early = send(staff_client, "post", f"{path}no-show/", {"version": 3})
    assert (early.status_code, early.json()["code"]) == (409, "invalid_transition")
    assert staff_client.get(path).json()["version"] == 3
    assert staff_client.delete(path, headers={"X-CSRFToken": csrf(staff_client)}).status_code == 405


@pytest.mark.parametrize("field", ["status", "created_by", "origin", "end_at", "reference"])
def test_patch_rejects_protected_fields(staff_client, make_table, field):
    make_table()
    pk = new(staff_client, STAFF).json()["id"]
    response = send(staff_client, "patch", f"{STAFF}{pk}/", {"version": 1, field: "CANCELLED"})
    assert response.status_code == 400 and field in response.json()["fields"]
    assert Booking.objects.get().version == 1


def test_patch_requires_version(staff_client, make_table):
    make_table()
    pk = new(staff_client, STAFF).json()["id"]
    response = send(staff_client, "patch", f"{STAFF}{pk}/", {"notes": "x"})
    assert "version" in response.json()["fields"]


# --- Configuration guards (T15) -----------------------------------------------------


def hours(client, **changes):
    data = client.get("/api/hours/").json()
    data.update(changes)
    return data


def test_staff_reads_but_does_not_manage_configuration(staff_client, make_table):
    table = make_table()
    for path in ("/api/tables/", "/api/hours/", "/api/closures/"):
        assert staff_client.get(path).status_code == 200
    data = hours(staff_client)
    closure = {"date": "2027-01-20", "reason": "Obras"}
    attempts = [
        send(staff_client, "post", "/api/tables/", {"code": "X", "capacity": 2}),
        send(staff_client, "patch", f"/api/tables/{table.id}/", {"is_active": False}),
        send(staff_client, "put", "/api/hours/", data),
        send(staff_client, "post", "/api/closures/", closure),
    ]
    assert {(r.status_code, r.json()["code"]) for r in attempts} == {(403, "permission_denied")}


def test_admin_manages_tables(admin_client):
    data = {"code": " m20 ", "capacity": 4, "zone": "TERRACE"}
    created = send(admin_client, "post", "/api/tables/", data)
    assert (created.status_code, created.json()["code"]) == (201, "M20")
    assert "code" in send(admin_client, "post", "/api/tables/", data).json()["fields"]
    invalid = send(admin_client, "post", "/api/tables/", {**data, "code": "MÉ1", "capacity": 3})
    assert set(invalid.json()["fields"]) == {"code", "capacity"}
    path = f"/api/tables/{created.json()['id']}/"
    assert send(admin_client, "patch", path, {"is_active": False}).json()["is_active"] is False


def test_table_changes_are_blocked_by_active_bookings(admin_client, make_table):
    table = make_table("M01", 4)
    booking = new(admin_client, STAFF, guests=3).json()
    path = f"/api/tables/{table.id}/"
    for change in ({"is_active": False}, {"capacity": 2}, {"zone": "TERRACE"}):
        response = send(admin_client, "patch", path, change)
        assert (response.status_code, response.json()["code"]) == (409, "table_conflict")
        assert response.json()["details"] == {"references": [booking["reference"]]}
    table.refresh_from_db()
    assert (table.is_active, table.capacity, table.zone) == (True, 4, "INTERIOR")
    assert send(admin_client, "patch", path, {"capacity": 6}).status_code == 200
    send(admin_client, "post", f"{STAFF}{booking['id']}/cancel/", {"version": 1})
    assert send(admin_client, "patch", path, {"is_active": False}).status_code == 200


def test_hours_changes_are_blocked_by_active_bookings(admin_client, make_table):
    make_table()
    booking = new(admin_client, STAFF).json()
    data = hours(admin_client)
    lunch = next(d for d in data["days"] if (d["weekday"], d["service"]) == (1, "LUNCH"))
    lunch["closing_time"] = "15:00"
    response = send(admin_client, "put", "/api/hours/", data)
    assert (response.status_code, response.json()["code"]) == (409, "schedule_conflict")
    assert response.json()["details"]["references"] == [booking["reference"]]
    lunch.update(closing_time="16:30", is_enabled=False)
    assert send(admin_client, "put", "/api/hours/", data).status_code == 409
    assert hours(admin_client) != data
    lunch.update(closing_time="15:30", is_enabled=True)
    data["reservation_duration_minutes"] = 120
    assert send(admin_client, "put", "/api/hours/", data).json() == data
    assert Booking.objects.get().end_at == services.local(Booking.objects.get().end_at)
    assert f"{services.local(Booking.objects.get().end_at):%H:%M}" == "15:30"


def test_closures_are_blocked_by_active_bookings(admin_client, make_table):
    make_table()
    booking = new(admin_client, STAFF).json()
    today = {"date": "2027-01-12", "reason": "Avería"}
    response = send(admin_client, "post", "/api/closures/", today)
    assert (response.status_code, response.json()["code"]) == (409, "schedule_conflict")
    past = send(admin_client, "post", "/api/closures/", {**today, "date": "2027-01-11"})
    assert "date" in past.json()["fields"]
    other = send(admin_client, "post", "/api/closures/", {**today, "date": "2027-01-13"})
    assert other.status_code == 201
    path = f"/api/closures/{other.json()['id']}/"
    assert send(admin_client, "patch", path, {"date": "2027-01-12"}).status_code == 409
    assert send(admin_client, "patch", path, {"reason": "Obras"}).json()["reason"] == "Obras"
    send(admin_client, "post", f"{STAFF}{booking['id']}/cancel/", {"version": 1})
    assert send(admin_client, "patch", path, {"date": "2027-01-12"}).status_code == 200
    assert new(admin_client, STAFF).status_code == 400
    assert send(admin_client, "delete", path).status_code == 204
    assert not Closure.objects.exists()
    assert new(admin_client, STAFF).status_code == 201


# --- Invalid data and abuse (T23) ---------------------------------------------------


@pytest.mark.parametrize(
    "field,value",
    [
        ("guests", 0),
        ("guests", 7),
        ("customer_name", "   "),
        ("customer_name", "x" * 121),
        ("customer_email", "no-es-email"),
        ("customer_phone", "12345"),
        ("customer_phone", "600<script>000001"),
        ("notes", "x" * 501),
        ("notes", "nulo\x00"),
        ("date", "12/01/2027"),
        ("time", "25:00"),
    ],
)
def test_invalid_input_is_rejected(api, make_table, field, value):
    make_table()
    response = new(api, **{field: value})
    assert response.status_code == 400
    assert list(response.json()["fields"]) == [field]


def test_notes_are_plain_text(staff_client, make_table):
    make_table()
    response = new(staff_client, STAFF, notes="<b>Alergia</b>")
    assert response["Content-Type"] == "application/json"
    assert response.json()["notes"] == "<b>Alergia</b>"


def test_public_rate_limit_counts_failures_and_expires(api, frozen):
    for _ in range(10):
        assert send(api, "post", PUBLIC, {}, key=uuid.uuid4()).status_code == 400
    blocked = new(api)
    assert (blocked.status_code, blocked.json()["code"]) == (429, "rate_limited")
    assert blocked["Retry-After"] == "600"
    assert "127.0.0.1" not in str(list(RateLimitBucket.objects.values()))
    frozen.set("2027-01-12 10:10")
    assert new(api).status_code == 409  # Not limited: there are no tables.
    call_command("purge_rate_limits")
    assert RateLimitBucket.objects.count() == 2


def test_global_limit_applies_without_trusted_ip(api, settings):
    settings.CLIENT_IP_META_KEY = ""
    settings.RATE_LIMITS = {**settings.RATE_LIMITS, "public_booking_global": (2, 600)}
    assert [new(api).status_code for _ in range(3)] == [409, 409, 429]


def test_login_rate_limit_counts_only_failures(api, staff_user, admin_user):
    for _ in range(9):
        assert login(api, staff_user.username, "mala").status_code == 401
    assert login(api, staff_user.username).status_code == 200
    for _ in range(10):
        assert login(api, staff_user.username.upper(), "mala").status_code == 401
    blocked = login(api, staff_user.username)
    assert blocked.status_code == 429 and int(blocked["Retry-After"]) > 0
    assert login(api, admin_user.username).status_code == 200


def test_database_outage_returns_503(staff_client, monkeypatch):
    def fail(*args, **kwargs):
        raise OperationalError("secret host")

    monkeypatch.setattr(Table.objects, "all", fail)
    response = staff_client.get("/api/tables/")
    assert (response.status_code, response.json()["code"]) == (503, "service_unavailable")
    assert "secret" not in response.content.decode()
