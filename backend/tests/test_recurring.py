"""006: weekly series, preview, atomicity and idempotency (T11, T12)."""

import datetime
import uuid

import pytest
from django.db import IntegrityError, transaction

from apps.bookings.models import Booking, IdempotencyRecord, RecurringBooking, Status
from apps.bookings.services import create_booking, create_series
from apps.restaurant.models import Closure

from .conftest import booking_data, send
from .test_booking_concurrency import race

URL = "/api/bookings/recurring/"
PREVIEW = f"{URL}preview/"
FRIDAYS = ["2027-01-15", "2027-01-22", "2027-01-29", "2027-02-05"]

pytestmark = [pytest.mark.django_db, pytest.mark.usefixtures("frozen")]


def series_data(**overrides):
    return booking_data(**{"date": FRIDAYS[0], "occurrence_count": 4, **overrides})


def schedule_only(**overrides):
    data = series_data(**overrides)
    return {name: data[name] for name in ("date", "time", "guests", "occurrence_count")}


def occupy(date, **extra):
    data = booking_data(date=datetime.date.fromisoformat(date), time=datetime.time(14), **extra)
    return create_booking(data, idempotency_key=uuid.uuid4())[0]


def nothing_created(existing=0):
    return (
        Booking.objects.count() == existing
        and not RecurringBooking.objects.exists()
        and IdempotencyRecord.objects.count() == existing
    )


def test_creates_linked_bookings_at_the_same_local_time(staff_client, staff_user, make_table):
    make_table()
    response = send(staff_client, "post", URL, series_data(), key=uuid.uuid4())
    assert response.status_code == 201
    body = response.json()
    assert body["series_reference"].startswith("SER-")
    assert [b["start_at"] for b in body["bookings"]] == [f"{d}T14:00:00+01:00" for d in FRIDAYS]
    assert len({b["reference"] for b in body["bookings"]}) == 4
    assert [b["series"]["occurrence_index"] for b in body["bookings"]] == [1, 2, 3, 4]
    assert {b["series"]["reference"] for b in body["bookings"]} == {body["series_reference"]}
    assert all(b["origin"] == "MANUAL" for b in body["bookings"])
    series = RecurringBooking.objects.get()
    assert (series.created_by, series.occurrence_count) == (staff_user, 4)

    found = staff_client.get("/api/bookings/", {"search": body["series_reference"]}).json()
    assert found["count"] == 4


def test_local_time_survives_dst_change(frozen, staff_client, make_table):
    """Clocks go forward on 28/03/2027: the local time stays, the offset changes."""
    frozen.set("2027-03-15 10:00")
    make_table()
    data = series_data(date="2027-03-19")
    body = send(staff_client, "post", URL, data, key=uuid.uuid4()).json()
    assert [b["start_at"] for b in body["bookings"]] == [
        "2027-03-19T14:00:00+01:00",
        "2027-03-26T14:00:00+01:00",
        "2027-04-02T14:00:00+02:00",
        "2027-04-09T14:00:00+02:00",
    ]
    assert len({b["reference"] for b in body["bookings"]}) == 4


def test_preview_reports_each_date_without_writing(staff_client, make_table):
    make_table()
    occupy(FRIDAYS[2])
    Closure.objects.create(date=FRIDAYS[3], reason="Avería")
    response = send(staff_client, "post", PREVIEW, schedule_only())
    assert response.status_code == 200
    body = response.json()
    assert body["valid"] is False
    assert [o["date"] for o in body["occurrences"]] == FRIDAYS
    assert [o.get("reason") for o in body["occurrences"]] == [None, None, "FULL", "CLOSED"]
    assert body["occurrences"][0]["table"]["code"] == "M01"
    assert nothing_created(existing=1)


def test_preview_without_capacity(staff_client, make_table):
    make_table()
    body = send(staff_client, "post", PREVIEW, schedule_only(guests=4)).json()
    assert {o["reason"] for o in body["occurrences"]} == {"NO_CAPACITY"}


def test_conflict_in_third_date_creates_nothing(staff_client, make_table):
    make_table()
    occupy(FRIDAYS[2])
    response = send(staff_client, "post", URL, series_data(), key=uuid.uuid4())
    assert response.status_code == 409
    assert response.json()["code"] == "series_conflict"
    assert response.json()["details"] == {"conflicts": [{"date": FRIDAYS[2], "reason": "FULL"}]}
    assert nothing_created(existing=1)


def test_failure_while_writing_rolls_back_everything(staff_user, make_table, monkeypatch):
    make_table()
    original, calls = Booking.objects.create, []

    def fail_on_third(**kwargs):
        calls.append(kwargs)
        if len(calls) == 3:
            raise RuntimeError("boom")
        return original(**kwargs)

    monkeypatch.setattr(Booking.objects, "create", fail_on_third)
    data = series_data(
        date=datetime.date(2027, 1, 15), time=datetime.time(14), status=Status.CONFIRMED
    )
    with pytest.raises(RuntimeError):
        create_series(data, idempotency_key=uuid.uuid4(), user=staff_user)
    assert len(calls) == 3
    assert nothing_created()


def test_automatic_table_may_vary_and_fixed_table_may_not(staff_client, make_table):
    first, second = make_table("M01"), make_table("M02")
    occupy(FRIDAYS[1])
    fixed = send(staff_client, "post", URL, series_data(table_id=first.id), key=uuid.uuid4())
    assert fixed.status_code == 409
    auto = send(staff_client, "post", URL, series_data(), key=uuid.uuid4())
    assert [b["table"]["code"] for b in auto.json()["bookings"]] == ["M01", "M02", "M01", "M01"]
    assert second.bookings.count() == 1


@pytest.mark.parametrize(
    ("overrides", "field"),
    [
        ({"occurrence_count": 1}, "occurrence_count"),
        ({"occurrence_count": 9}, "occurrence_count"),
        ({"date": "2027-03-26", "occurrence_count": 4}, "occurrence_count"),
        ({"date": "2027-01-08"}, "date"),
        ({"date": "2027-01-12", "time": "09:00"}, "time"),
        ({"time": "14:10"}, "time"),
        ({"table_id": 99999}, "table_id"),
        ({"frequency": "daily"}, "frequency"),
    ],
)
def test_invalid_input_is_400_in_preview_and_creation(staff_client, make_table, overrides, field):
    make_table()
    for url in (PREVIEW, URL):
        response = send(staff_client, "post", url, series_data(**overrides), key=uuid.uuid4())
        assert response.status_code == 400
        assert field in response.json()["fields"]
    assert nothing_created()


def test_last_date_exactly_at_the_horizon(staff_client, make_table):
    """Today + 90 days is Monday 12/04/2027: still inside the limit."""
    make_table()
    data = schedule_only(date="2027-04-05", occurrence_count=2)
    assert send(staff_client, "post", PREVIEW, data).status_code == 200


def test_replay_returns_minimal_result_and_current_statuses(staff_client, make_table):
    make_table()
    key = uuid.uuid4()
    body = send(staff_client, "post", URL, series_data(), key=key).json()
    booking = body["bookings"][0]
    send(staff_client, "post", f"/api/bookings/{booking['id']}/cancel/", {"version": 1})

    replay = send(staff_client, "post", URL, series_data(), key=key)
    assert replay.status_code == 200
    result = replay.json()
    assert result["replayed"] is True
    assert result["series_reference"] == body["series_reference"]
    assert result["bookings"][0]["status"] == "CONFIRMED"
    assert list(result["current_statuses"].values()).count("CANCELLED") == 1
    assert "Persona Demo" not in replay.content.decode()
    assert Booking.objects.count() == 4

    changed = send(staff_client, "post", URL, series_data(guests=1), key=key)
    assert (changed.status_code, changed.json()["code"]) == (409, "idempotency_conflict")


def test_editing_or_cancelling_one_occurrence_leaves_the_rest(staff_client, make_table):
    make_table()
    body = send(staff_client, "post", URL, series_data(), key=uuid.uuid4()).json()
    first, second, *rest = [b["id"] for b in body["bookings"]]
    edited = send(staff_client, "patch", f"/api/bookings/{first}/", {"version": 1, "time": "14:30"})
    assert edited.json()["series"]["occurrence_index"] == 1
    send(staff_client, "post", f"/api/bookings/{second}/cancel/", {"version": 1})
    others = Booking.objects.filter(pk__in=rest)
    assert {(b.status, b.version) for b in others} == {("CONFIRMED", 1)}
    assert RecurringBooking.objects.get().local_time == datetime.time(14)


def test_requires_staff_csrf_and_key(api, staff_client, make_table):
    make_table()
    assert send(staff_client, "post", URL, series_data()).status_code == 400
    assert staff_client.post(URL, series_data(), format="json").status_code == 403
    send(staff_client, "post", "/api/auth/logout/")
    for url in (URL, PREVIEW):
        assert send(api, "post", url, series_data(), key=uuid.uuid4()).status_code == 403
    assert nothing_created()


def test_database_rejects_inconsistent_series_data(make_table):
    make_table()
    booking = occupy(FRIDAYS[0])
    series = RecurringBooking.objects.create(
        first_date=FRIDAYS[0], local_time="14:00", occurrence_count=2
    )
    for changes in ({"series": series}, {"occurrence_index": 1}):
        with pytest.raises(IntegrityError), transaction.atomic():
            Booking.objects.filter(pk=booking.pk).update(**changes)
    with pytest.raises(IntegrityError), transaction.atomic():
        IdempotencyRecord.objects.update(series=series)
    with pytest.raises(IntegrityError), transaction.atomic():
        RecurringBooking.objects.update(occurrence_count=9)


@pytest.mark.django_db(transaction=True, serialized_rollback=True)
def test_race_between_series_and_single_booking(staff_user, make_table):
    """Only one table: either the whole series or the single booking, never a partial one."""
    make_table()
    data = series_data(
        date=datetime.date(2027, 1, 15), time=datetime.time(14), status=Status.CONFIRMED
    )
    results = race(
        lambda: create_series(data, idempotency_key=uuid.uuid4(), user=staff_user),
        lambda: occupy(FRIDAYS[2]),
    )
    if results == ["booking_conflict", "ok"]:
        assert Booking.objects.filter(series__isnull=False).count() == 4
        assert Booking.objects.count() == 4
    else:
        assert results == ["ok", "series_conflict"]
        assert nothing_created(existing=1)


@pytest.mark.django_db(transaction=True, serialized_rollback=True)
def test_race_between_two_series(staff_user, make_table):
    make_table()
    data = series_data(
        date=datetime.date(2027, 1, 15), time=datetime.time(14), status=Status.CONFIRMED
    )

    def create():
        create_series(data, idempotency_key=uuid.uuid4(), user=staff_user)

    assert race(create, create) == ["ok", "series_conflict"]
    assert (Booking.objects.count(), RecurringBooking.objects.count()) == (4, 1)
