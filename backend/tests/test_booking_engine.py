"""004: availability, assignment, overlap, editing and transitions (T03-T08, T14)."""

import datetime
import uuid

import pytest
from django.contrib import admin
from django.db import IntegrityError, transaction

from apps.bookings import services
from apps.bookings.models import Booking, IdempotencyRecord, Origin, Status
from apps.core.exceptions import ApiError
from apps.restaurant.models import Availability, Closure, RestaurantSettings, Table

from .conftest import booking_data

pytestmark = [pytest.mark.django_db, pytest.mark.usefixtures("frozen")]

D = datetime.date
T = datetime.time
TODAY = D(2027, 1, 12)


def create(user=None, key=None, **overrides):
    data = booking_data(date=TODAY, time=T(14), **overrides)
    if user:
        data = {"table_id": None, "status": Status.CONFIRMED, **data}
    return services.create_booking(data, idempotency_key=key or uuid.uuid4(), user=user)[0]


def at(hour, minute=0):
    return services.to_aware(TODAY, T(hour, minute))


def insert(table, start, end, status=Status.CONFIRMED):
    """Direct insert, bypassing the services."""
    return Booking.objects.create(
        table=table,
        customer_name="Directa",
        customer_email="d@example.invalid",
        customer_phone="600000000",
        guests=2,
        start_at=start,
        end_at=end,
        status=status,
        origin=Origin.MANUAL,
    )


def error(fn, *args, **kwargs) -> ApiError:
    with pytest.raises(ApiError) as exc:
        fn(*args, **kwargs)
    return exc.value


def times(date=TODAY, guests=2, **kwargs):
    result = services.get_availability(date, guests, horizon_days=90, **kwargs)
    return {f"{services.local(s['slot'].start_at):%H:%M}": s["reason"] for s in result["slots"]}


# --- T03 assignment -----------------------------------------------------------------


def test_assigns_smallest_fitting_table_then_next(make_table):
    make_table("M06", 6)
    make_table("M03", 4)
    make_table("M02", 2)
    make_table("M01", 2, is_active=False)
    assert [create().table.code for _ in range(3)] == ["M02", "M03", "M06"]
    assert error(create).error_code == "booking_conflict"


def test_no_table_for_the_party_size(make_table):
    make_table("M01", 2)
    assert error(create, guests=4).status_code == 409
    assert set(times(guests=4).values()) == {"NO_CAPACITY"}


def test_requested_table_is_never_replaced(make_table, staff_user):
    small, big = make_table("M01", 2), make_table("M02", 4)
    off = make_table("M03", 4, is_active=False)
    assert create(staff_user, table_id=big.id).table == big
    assert error(create, staff_user, table_id=big.id).error_code == "booking_conflict"
    assert "table_id" in error(create, staff_user, table_id=small.id, guests=4).fields
    assert "table_id" in error(create, staff_user, table_id=off.id).fields


# --- T04/T05 overlap ----------------------------------------------------------------


@pytest.mark.parametrize(
    "start,end",
    [
        ((14, 0), (15, 30)),
        ((13, 0), (14, 1)),
        ((15, 29), (17, 0)),
        ((14, 30), (15, 0)),
        ((13, 0), (17, 0)),
    ],
)
def test_overlap_rejected_by_service_and_database(make_table, start, end):
    table = make_table()
    insert(table, at(14), at(15, 30))
    assert error(services.choose_table, at(*start), at(*end), 2).status_code == 409
    with pytest.raises(IntegrityError), transaction.atomic():
        insert(table, at(*start), at(*end))


def test_adjacent_other_table_and_terminal_are_allowed(make_table):
    table, other = make_table("M01"), make_table("M02")
    insert(table, at(14), at(15, 30))
    insert(table, at(15, 30), at(17))
    insert(table, at(12, 30), at(14))
    insert(other, at(14), at(15, 30))
    for status in (Status.CANCELLED, Status.NO_SHOW, Status.COMPLETED):
        insert(table, at(14), at(15, 30), status)


def test_constraint_violation_becomes_conflict(make_table, monkeypatch):
    table = make_table()
    create()
    monkeypatch.setattr(services, "choose_table", lambda *a, **k: table)
    assert error(create).error_code == "booking_conflict"
    assert Booking.objects.count() == 1
    assert IdempotencyRecord.objects.count() == 1


# --- T06 slots ----------------------------------------------------------------------


def test_slots_follow_hours_duration_and_current_time(make_table, frozen):
    make_table()
    assert list(times()) == [
        "13:00", "13:30", "14:00", "14:30", "15:00",
        "20:00", "20:30", "21:00", "21:30", "22:00",
    ]  # fmt: skip
    create()
    assert times()["14:00"] == times()["13:00"] == times()["15:00"] == "FULL"
    assert times(exclude_id=Booking.objects.get().pk)["14:00"] is None
    frozen.set("2027-01-12 13:30")
    assert times()["13:00"] == "PAST"
    assert times()["13:30"] == "FULL"


def test_closed_days_and_disabled_services(make_table):
    make_table()
    assert times(D(2027, 1, 18)) == {}  # Monday
    Availability.objects.filter(weekday=1, service="DINNER").update(is_enabled=False)
    assert list(times())[-1] == "15:00"
    Closure.objects.create(date=TODAY, reason="Obras")
    assert times() == {}
    assert "date" in error(create).fields


@pytest.mark.parametrize("time", [T(13, 10), T(12, 30), T(15, 30), T(9)])
def test_creation_revalidates_the_grid(make_table, time):
    make_table()
    data = booking_data(date=TODAY, time=time)
    result = error(services.create_booking, data, idempotency_key=uuid.uuid4())
    assert "time" in result.fields
    assert not Booking.objects.exists()


def test_horizons(make_table, staff_user):
    make_table()
    services.check_horizon(TODAY + datetime.timedelta(days=30), 30)
    assert "date" in error(services.check_horizon, TODAY + datetime.timedelta(days=31), 30).fields
    assert "date" in error(services.check_horizon, TODAY - datetime.timedelta(days=1), 30).fields
    data = booking_data(date=D(2027, 3, 12), time=T(14))
    assert "date" in error(services.create_booking, data, idempotency_key=uuid.uuid4()).fields
    staff = {**data, "table_id": None, "status": Status.PENDING}
    services.create_booking(staff, idempotency_key=uuid.uuid4(), user=staff_user)


@pytest.mark.parametrize("date", [D(2027, 3, 28), D(2027, 10, 31)])
def test_dst_gap_and_ambiguous_times_are_rejected(date):
    assert "time" in error(services.to_aware, date, T(2, 30)).fields


# --- T07 settings changes -----------------------------------------------------------


def test_duration_change_keeps_existing_interval(make_table):
    make_table()
    booking = create()
    RestaurantSettings.objects.update(reservation_duration_minutes=120, booking_interval_minutes=60)
    booking = services.update_booking(booking.pk, 1, {"notes": "Alergia"})
    assert booking.end_at == at(15, 30)
    booking = services.update_booking(booking.pk, 2, {"guests": 1})
    assert booking.end_at == at(15, 30)
    booking = services.update_booking(booking.pk, 3, {"time": T(20)})
    assert (booking.start_at, booking.end_at) == (at(20), at(22))


# --- T08 editing --------------------------------------------------------------------


def test_edit_excludes_itself_and_checks_version(make_table):
    table = make_table()
    booking = create()
    updated = services.update_booking(booking.pk, 1, {"time": T(14, 30), "table_id": table.id})
    assert (updated.version, updated.start_at) == (2, at(14, 30))
    stale = error(services.update_booking, booking.pk, 1, {"notes": "x"})
    assert (stale.error_code, stale.status_code) == ("stale_version", 409)


def test_edit_conflict_changes_nothing(make_table):
    first, second = make_table("M01"), make_table("M02")
    create()
    booking = create()
    assert booking.table == second
    result = error(services.update_booking, booking.pk, 1, {"table_id": first.id, "notes": "x"})
    assert result.error_code == "booking_conflict"
    booking.refresh_from_db()
    assert (booking.table, booking.notes, booking.version) == (second, "", 1)


def test_more_guests_reassigns_when_table_is_omitted(make_table):
    make_table("M01", 2)
    big = make_table("M02", 4)
    assert services.update_booking(create().pk, 1, {"guests": 4}).table == big


def test_started_and_terminal_bookings_restrict_editing(make_table, frozen):
    make_table("M01"), make_table("M02")
    started, cancelled = create(), create()
    services.transition_booking(cancelled.pk, 1, "cancel")
    frozen.set("2027-01-12 14:10")
    services.transition_booking(started.pk, 1, "arrive")
    for changes in ({"time": T(20)}, {"guests": 1}, {"table_id": None}):
        result = error(services.update_booking, started.pk, 2, changes)
        assert result.error_code == "invalid_transition"
    assert services.update_booking(started.pk, 2, {"notes": "Tarta"}).notes == "Tarta"
    result = error(services.update_booking, cancelled.pk, 2, {"notes": "x"})
    assert result.error_code == "invalid_transition"


# --- T14 transitions ----------------------------------------------------------------

BEFORE, DURING, AFTER = "2027-01-12 13:59", "2027-01-12 14:00", "2027-01-12 15:30"
VALID = {
    (Status.PENDING, "confirm", BEFORE): Status.CONFIRMED,
    (Status.PENDING, "confirm", DURING): Status.CONFIRMED,
    (Status.PENDING, "no_show", DURING): Status.NO_SHOW,
    (Status.PENDING, "no_show", AFTER): Status.NO_SHOW,
    (Status.CONFIRMED, "arrive", DURING): Status.IN_PROGRESS,
    (Status.CONFIRMED, "no_show", DURING): Status.NO_SHOW,
    (Status.CONFIRMED, "no_show", AFTER): Status.NO_SHOW,
}
for _moment in (BEFORE, DURING, AFTER):
    VALID[Status.PENDING, "cancel", _moment] = Status.CANCELLED
    VALID[Status.CONFIRMED, "cancel", _moment] = Status.CANCELLED
    VALID[Status.IN_PROGRESS, "complete", _moment] = Status.COMPLETED


@pytest.mark.parametrize("moment", [BEFORE, DURING, AFTER])
@pytest.mark.parametrize("action", list(services.TRANSITIONS))
@pytest.mark.parametrize("status", list(Status))
def test_transition_matrix(make_table, frozen, status, action, moment):
    booking = insert(make_table(), at(14), at(15, 30), status)
    frozen.set(moment)
    expected = VALID.get((status, action, moment))
    assert (action in services.allowed_actions(booking)) is (expected is not None)
    if expected is None:
        result = error(services.transition_booking, booking.pk, 1, action)
        assert result.error_code == "invalid_transition"
        booking.refresh_from_db()
        assert (booking.status, booking.version) == (status, 1)
        return
    booking = services.transition_booking(booking.pk, 1, action)
    assert (booking.status, booking.version) == (expected, 2)
    assert (booking.arrived_at is not None) is (action == "arrive")
    assert (booking.completed_at is not None) is (action == "complete")
    assert error(services.transition_booking, booking.pk, 1, action).error_code == "stale_version"


def test_cancelling_frees_the_table(make_table):
    make_table()
    services.transition_booking(create().pk, 1, "cancel")
    create()


def test_critical_models_are_not_editable_from_django_admin():
    for model in (Booking, Table, Availability, Closure, RestaurantSettings):
        assert not admin.site.is_registered(model)
