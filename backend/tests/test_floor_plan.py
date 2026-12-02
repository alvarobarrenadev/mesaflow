"""008: table state at an instant (BR11) and floor plan endpoint (T16)."""

import datetime

import pytest

from apps.bookings.models import Booking, Origin, Status
from apps.bookings.services import to_aware
from apps.restaurant.models import Closure

pytestmark = [pytest.mark.django_db, pytest.mark.usefixtures("frozen")]

URL = "/api/tables/status/"
DAY = "2027-01-12"


def add(table, time="14:00", date=DAY, status=Status.CONFIRMED, name="Ana"):
    start = to_aware(datetime.date.fromisoformat(date), datetime.time.fromisoformat(time))
    return Booking.objects.create(
        table=table,
        customer_name=name,
        customer_email="demo@example.invalid",
        customer_phone="600000000",
        guests=2,
        start_at=start,
        end_at=start + datetime.timedelta(minutes=90),
        status=status,
        origin=Origin.MANUAL,
    )


def plan(client, **params):
    response = client.get(URL, {"date": DAY, "time": "14:00", **params})
    assert response.status_code == 200, response.json()
    return response.json()


def states(body):
    return {table["code"]: table["state"] for table in body["tables"]}


@pytest.mark.parametrize(
    ("time", "state"),
    [("13:59", "AVAILABLE"), ("14:00", "RESERVED"), ("15:29", "RESERVED"), ("15:30", "AVAILABLE")],
)
def test_interval_is_half_open(staff_client, make_table, time, state):
    add(make_table())
    assert states(plan(staff_client, time=time)) == {"M01": state}


@pytest.mark.parametrize(
    ("status", "state"),
    [
        (Status.PENDING, "RESERVED"),
        (Status.CONFIRMED, "RESERVED"),
        (Status.IN_PROGRESS, "OCCUPIED"),
        (Status.COMPLETED, "AVAILABLE"),
        (Status.CANCELLED, "AVAILABLE"),
        (Status.NO_SHOW, "AVAILABLE"),
    ],
)
def test_state_by_booking_status(staff_client, make_table, status, state):
    add(make_table(), status=status)
    assert states(plan(staff_client)) == {"M01": state}


def test_counts_follow_the_zone_filter(staff_client, make_table):
    add(make_table("M01"))
    add(make_table("M02"), status=Status.IN_PROGRESS)
    make_table("M03"), make_table("M09", zone="TERRACE")
    make_table("M10", zone="TERRACE", is_active=False)
    body = plan(staff_client)
    assert body["counts"] == {"available": 2, "reserved": 1, "occupied": 1, "disabled": 1}
    terrace = plan(staff_client, zone="TERRACE")
    assert states(terrace) == {"M09": "AVAILABLE", "M10": "DISABLED"}
    assert terrace["counts"] == {"available": 1, "reserved": 0, "occupied": 0, "disabled": 1}


def test_current_and_upcoming_bookings(staff_client, make_table):
    table = make_table()
    current = add(table)
    add(table, "13:00", date="2027-01-08")
    add(table, "20:00", status=Status.CANCELLED)
    later = [add(table, "20:00", date=f"2027-01-{day}") for day in range(19, 12, -1)]
    [item] = plan(staff_client)["tables"]
    assert item["current_booking"]["id"] == current.id
    assert [b["id"] for b in item["upcoming"]] == [b.id for b in reversed(later)][:5]
    # At another instant the same booking is just the next one.
    [item] = plan(staff_client, time="13:00")["tables"]
    assert item["current_booking"] is None
    assert item["upcoming"][0]["id"] == current.id


def test_closed_context(staff_client, make_table):
    make_table()
    assert plan(staff_client)["closed"] is False
    assert plan(staff_client, time="16:30")["closed"] is True
    assert plan(staff_client, date="2027-01-11")["closed"] is True
    Closure.objects.create(date=DAY, reason="Avería")
    assert plan(staff_client)["closed"] is True


def test_overdue_bookings_are_reported_apart(staff_client, make_table, frozen):
    booking = add(make_table(), status=Status.IN_PROGRESS)
    assert plan(staff_client)["overdue_in_progress"] == []
    frozen.set(f"{DAY} 15:30")
    body = plan(staff_client, time="15:30")
    assert states(body) == {"M01": "AVAILABLE"}
    assert [b["id"] for b in body["overdue_in_progress"]] == [booking.id]


def test_defaults_to_now_and_empty_restaurant(staff_client, frozen):
    frozen.set(f"{DAY} 14:07")
    body = staff_client.get(URL).json()
    assert (body["date"], body["time"], body["tables"]) == (DAY, "14:07", [])
    assert set(body["counts"].values()) == {0}


@pytest.mark.parametrize("params", [{"time": "25:00"}, {"date": "x"}, {"zone": "ROOF"}])
def test_invalid_parameters(staff_client, params):
    assert staff_client.get(URL, params).status_code == 400


def test_is_private_and_query_count_is_constant(
    api, staff_client, make_table, django_assert_max_num_queries
):
    for index in range(1, 7):
        table = make_table(f"M{index:02}")
        add(table), add(table, "20:00")
    with django_assert_max_num_queries(10):
        plan(staff_client)
    staff_client.logout()
    assert api.get(URL).status_code == 403
