"""005: paginated list, filters, search and calendar ranges (T18)."""

import datetime

import pytest

from apps.bookings.models import Booking, Origin, Status
from apps.bookings.services import to_aware
from apps.restaurant.models import Closure

pytestmark = [pytest.mark.django_db, pytest.mark.usefixtures("frozen")]

LIST = "/api/bookings/"
CALENDAR = "/api/bookings/calendar/"


@pytest.fixture
def add(make_table):
    tables = {"M01": make_table("M01"), "M09": make_table("M09", zone="TERRACE")}

    def build(name, date="2027-01-12", hour=14, table="M01", status=Status.CONFIRMED, **extra):
        start = to_aware(datetime.date.fromisoformat(date), datetime.time(hour))
        return Booking.objects.create(
            table=tables[table],
            customer_name=name,
            customer_email=extra.get("email", "demo@example.invalid"),
            customer_phone=extra.get("phone", "600000000"),
            guests=2,
            start_at=start,
            end_at=start + datetime.timedelta(minutes=90),
            status=status,
            origin=Origin.MANUAL,
        )

    return build


def names(response, key):
    assert response.status_code == 200, response.json()
    return [item["customer_name"] for item in response.json()[key]]


def test_list_order_and_pagination(staff_client, add):
    for day in range(1, 26):
        add(f"C{day}", f"2027-02-{day:02}")
    first = staff_client.get(LIST)
    assert first.json()["count"] == 25 and len(first.json()["results"]) == 20
    assert names(first, "results")[0] == "C25"
    assert names(staff_client.get(LIST, {"page": 2}), "results")[-1] == "C1"
    assert len(staff_client.get(LIST, {"page_size": 500}).json()["results"]) == 25
    assert staff_client.get(LIST, {"page": 9}).json()["code"] == "not_found"


def test_list_search_and_filters(staff_client, add):
    ana = add("Ana López", phone="611222333", email="ana@example.invalid")
    add("Berta", "2027-01-13", table="M09", status=Status.CANCELLED)
    for search in ("ana l", "611222", "ANA@example", ana.reference[4:].lower()):
        assert names(staff_client.get(LIST, {"search": search}), "results") == ["Ana López"]
    assert names(staff_client.get(LIST), "results") == ["Berta", "Ana López"]
    for params, expected in (
        ({"date": "2027-01-12"}, ["Ana López"]),
        ({"zone": "TERRACE"}, ["Berta"]),
        ({"status": "CANCELLED"}, ["Berta"]),
        ({"table": ana.table_id}, ["Ana López"]),
        ({"search": "%"}, []),
    ):
        assert names(staff_client.get(LIST, params), "results") == expected
    assert staff_client.get(LIST, {"status": "X"}).status_code == 400


def test_calendar_range_is_half_open_and_hides_cancelled(staff_client, add):
    add("Antes", "2027-01-11")
    add("Dentro")
    add("Fin", "2027-01-13")
    add("Cancelada", hour=20, status=Status.CANCELLED)
    day = {"start": "2027-01-12", "end": "2027-01-13"}
    response = staff_client.get(CALENDAR, day)
    assert names(response, "events") == ["Dentro"]
    event = response.json()["events"][0]
    assert event["end_at"] == "2027-01-12T15:30:00+01:00"
    assert "customer_phone" not in event
    assert names(staff_client.get(CALENDAR, {**day, "status": "CANCELLED"}), "events") == [
        "Cancelada"
    ]
    week = {"start": "2027-01-11", "end": "2027-01-18"}
    assert names(staff_client.get(CALENDAR, week), "events") == ["Antes", "Dentro", "Fin"]


def test_calendar_filters_by_service_and_zone(staff_client, add):
    add("Comida")
    add("Cena", hour=20, table="M09")
    add("Histórica", hour=17)
    day = {"start": "2027-01-12", "end": "2027-01-13"}
    assert names(staff_client.get(CALENDAR, {**day, "service": "LUNCH"}), "events") == ["Comida"]
    assert names(staff_client.get(CALENDAR, {**day, "service": "DINNER"}), "events") == ["Cena"]
    assert names(staff_client.get(CALENDAR, {**day, "zone": "TERRACE"}), "events") == ["Cena"]


def test_calendar_closed_periods(staff_client):
    Closure.objects.create(date=datetime.date(2027, 1, 13), reason="Obras")
    query = {"start": "2027-01-11", "end": "2027-01-14"}
    periods = staff_client.get(CALENDAR, query).json()["closed_periods"]
    assert [(p["start_at"][5:16], p["end_at"][5:16], p["full_day"]) for p in periods] == [
        ("01-11T00:00", "01-12T00:00", True),
        ("01-12T00:00", "01-12T13:00", False),
        ("01-12T16:30", "01-12T20:00", False),
        ("01-12T23:30", "01-13T00:00", False),
        ("01-13T00:00", "01-14T00:00", True),
    ]


def test_calendar_query_count_does_not_grow(staff_client, add, django_assert_max_num_queries):
    for day in range(1, 11):
        add(f"C{day}", f"2027-02-{day:02}")
    with django_assert_max_num_queries(6):
        staff_client.get(CALENDAR, {"start": "2027-02-01", "end": "2027-03-15"})


@pytest.mark.parametrize("end", ["2027-01-12", "2027-01-01", "2027-02-24", "mal"])
def test_calendar_rejects_invalid_ranges(staff_client, end):
    assert staff_client.get(CALENDAR, {"start": "2027-01-12", "end": end}).status_code == 400


def test_reads_require_staff(api):
    for path in (LIST, f"{CALENDAR}?start=2027-01-12&end=2027-01-13"):
        assert api.get(path).json()["code"] == "not_authenticated"
