"""004: real races over independent PostgreSQL connections (T09, T10, T13, T15)."""

import datetime
import threading
import uuid

import pytest
from django.db import connection

from apps.bookings.models import Booking
from apps.bookings.services import create_booking
from apps.core.exceptions import ApiError
from apps.restaurant.admin_services import create_closure
from apps.restaurant.models import Closure

from .conftest import booking_data

pytestmark = [
    pytest.mark.django_db(transaction=True, serialized_rollback=True),
    pytest.mark.usefixtures("frozen"),
]

TODAY = datetime.date(2027, 1, 12)


def race(*operations):
    """Run the operations at once, each on its own connection; return their outcomes."""
    barrier = threading.Barrier(len(operations))
    results = [None] * len(operations)

    def run(index, operation):
        try:
            connection.ensure_connection()
            barrier.wait(timeout=10)
            operation()
            results[index] = "ok"
        except ApiError as exc:
            results[index] = exc.error_code
        except Exception as exc:
            results[index] = repr(exc)
        finally:
            connection.close()

    threads = [
        threading.Thread(target=run, args=item, daemon=True) for item in enumerate(operations)
    ]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join(timeout=20)
        assert not thread.is_alive()
    return sorted(results)


def book(key=None):
    data = booking_data(date=TODAY, time=datetime.time(14))
    return lambda: create_booking(data, idempotency_key=key or uuid.uuid4())


def test_last_table_goes_to_exactly_one(make_table):
    make_table()
    assert race(*[book() for _ in range(4)]) == ["booking_conflict"] * 3 + ["ok"]
    assert Booking.objects.count() == 1


def test_two_tables_serve_both_requests(make_table):
    make_table("M01"), make_table("M02")
    assert race(book(), book()) == ["ok", "ok"]
    assert set(Booking.objects.values_list("table__code", flat=True)) == {"M01", "M02"}


def test_same_key_in_parallel_creates_one_booking(make_table):
    make_table("M01"), make_table("M02")
    key = uuid.uuid4()
    assert race(book(key), book(key)) == ["ok", "ok"]
    assert Booking.objects.count() == 1


def test_closure_and_booking_never_coexist(make_table):
    make_table()
    results = race(book(), lambda: create_closure({"date": TODAY, "reason": "Avería"}))
    assert results in (["ok", "schedule_conflict"], ["ok", "validation_error"])
    assert Booking.objects.count() + Closure.objects.count() == 1
