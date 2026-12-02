"""010: dashboard metrics (BR12) and coherence with the floor plan (AC12, T16)."""

import datetime

import pytest

from apps.bookings.models import Booking, Status
from apps.bookings.services import local
from apps.restaurant.models import Availability, Closure

from .test_floor_plan import DAY, add, plan

pytestmark = [pytest.mark.django_db, pytest.mark.usefixtures("frozen")]

URL = "/api/dashboard/"


def dashboard(client, **params):
    response = client.get(URL, {"date": DAY, "time": "14:00", **params})
    assert response.status_code == 200, response.json()
    return response.json()


def test_daily_totals_exclude_cancelled_and_no_show(staff_client, make_table):
    table = make_table(capacity=4)
    for hour, status in zip(
        ("13:00", "14:30", "20:00", "20:00", "21:30"),
        (Status.COMPLETED, Status.CONFIRMED, Status.CANCELLED, Status.NO_SHOW, Status.PENDING),
        strict=True,
    ):
        add(table, hour, status=status)
    add(table, date="2027-01-13")
    body = dashboard(staff_client)
    assert (body["reservations_count"], body["guests_count"]) == (3, 6)
    assert body["services"] == [
        {"service": "LUNCH", "count": 2, "guests": 4},
        {"service": "DINNER", "count": 1, "guests": 2},
    ]
    hourly = {item["time"]: item["count"] for item in body["hourly"]}
    assert len(hourly) == 10
    assert {time: count for time, count in hourly.items() if count} == {
        "13:00": 1,
        "14:30": 1,
        "21:30": 1,
    }


@pytest.mark.parametrize("time", ["13:59", "14:00", "15:29", "15:30", "17:00", "20:00"])
def test_same_counters_as_floor_plan(staff_client, make_table, time):
    add(make_table("M01"))
    add(make_table("M02"), status=Status.IN_PROGRESS)
    add(make_table("M03"), status=Status.COMPLETED)
    add(make_table("M04"), "20:00")
    make_table("M05", is_active=False)
    body, counts = dashboard(staff_client, time=time), plan(staff_client, time=time)["counts"]
    assert body["available_tables"] == counts["available"]
    assert body["reserved_tables"] == counts["reserved"]
    assert body["occupied_tables"] == counts["occupied"]
    assert body["active_tables"] == 4
    busy = counts["reserved"] + counts["occupied"]
    assert body["occupancy_percent"] == busy * 25


def test_no_active_tables_never_divides_by_zero(staff_client, make_table):
    assert dashboard(staff_client)["occupancy_percent"] is None
    make_table(is_active=False)
    body = dashboard(staff_client)
    assert (body["occupancy_percent"], body["active_tables"]) == (None, 0)


def test_upcoming_is_limited_to_pending_bookings_of_the_day(staff_client, make_table, frozen):
    frozen.set(f"{DAY} 14:00")
    tables = [make_table(f"M{index:02}") for index in range(1, 8)]
    add(tables[0], "13:00", name="Pasada")
    add(tables[1], "14:00", status=Status.IN_PROGRESS, name="En curso")
    add(tables[2], date="2027-01-13", name="Mañana")
    for index, table in enumerate(tables):
        add(table, "20:00", name=f"N{index}")
    add(tables[3], "14:00", name="Ahora")
    names = [item["customer_name"] for item in dashboard(staff_client)["upcoming"]]
    assert names == ["Ahora", "N0", "N1", "N2", "N3", "N4"]
    assert dashboard(staff_client, date="2027-01-08")["upcoming"] == []


def test_bookings_outside_current_hours_are_unassigned(staff_client, make_table):
    add(make_table(), "20:00")
    Availability.objects.filter(service="DINNER").update(is_enabled=False)
    body = dashboard(staff_client)
    assert body["services"] == [
        {"service": "LUNCH", "count": 0, "guests": 0},
        {"service": None, "count": 1, "guests": 2},
    ]
    assert {"time": "20:00", "count": 1} in body["hourly"]


def test_closed_day_is_empty(staff_client, make_table):
    make_table()
    Closure.objects.create(date=DAY, reason="Avería")
    body = dashboard(staff_client)
    assert (body["closed"], body["hourly"], body["services"]) == (True, [], [])
    assert body["reservations_count"] == 0


def test_defaults_private_and_bounded_queries(
    api, staff_client, make_table, frozen, django_assert_max_num_queries
):
    frozen.set(f"{DAY} 14:07")
    for index in range(1, 7):
        add(make_table(f"M{index:02}"))
    with django_assert_max_num_queries(14):
        body = staff_client.get(URL).json()
    assert (body["date"], body["time"]) == (DAY, "14:07")
    assert local(Booking.objects.first().start_at).date() == datetime.date.fromisoformat(DAY)
    staff_client.logout()
    assert api.get(URL).status_code == 403
