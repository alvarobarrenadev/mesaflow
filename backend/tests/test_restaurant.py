"""003: restaurant configuration models, constraints, services and seed (T24)."""

import datetime
from dataclasses import replace

import pytest
from django.core.management import call_command
from django.db import IntegrityError, connection, transaction

from apps.bookings.models import Booking, IdempotencyRecord
from apps.bookings.services import local
from apps.core.exceptions import ApiError
from apps.restaurant.management.commands.seed_demo import DEMO_TABLES
from apps.restaurant.models import (
    Availability,
    Closure,
    RestaurantSettings,
    Service,
    Table,
    Zone,
)
from apps.restaurant.services import (
    active_capacity,
    current_schedule,
    get_settings,
    lock_restaurant,
    service_windows,
    validate_schedule,
)

from .conftest import send

pytestmark = pytest.mark.django_db

T = datetime.time
TUESDAY = datetime.date(2027, 1, 12)
MONDAY = datetime.date(2027, 1, 11)


def assert_integrity_error(fn):
    with pytest.raises(IntegrityError), transaction.atomic():
        fn()


# --- Settings singleton -------------------------------------------------------------


def test_migrations_create_settings_singleton_with_defaults():
    settings = get_settings()
    assert settings.pk == 1
    assert settings.reservation_duration_minutes == 90
    assert settings.booking_interval_minutes == 30
    assert settings.address and settings.phone and settings.email
    assert RestaurantSettings.objects.count() == 1


def test_settings_singleton_enforced_by_database():
    assert_integrity_error(
        lambda: RestaurantSettings.objects.create(id=2, address="x", phone="1", email="a@b.es")
    )


@pytest.mark.parametrize(
    "field,value", [("reservation_duration_minutes", 45), ("booking_interval_minutes", 20)]
)
def test_settings_choices_enforced_by_database(field, value):
    assert_integrity_error(lambda: RestaurantSettings.objects.filter(pk=1).update(**{field: value}))


def test_settings_cannot_be_deleted():
    with pytest.raises(RuntimeError):
        get_settings().delete()


def test_lock_restaurant_requires_atomic_block():
    with pytest.raises(RuntimeError):
        # pytest-django wraps tests in atomic; simulate a caller outside one.
        connection.in_atomic_block, previous = False, connection.in_atomic_block
        try:
            lock_restaurant()
        finally:
            connection.in_atomic_block = previous


def test_lock_restaurant_locks_the_singleton():
    with transaction.atomic():
        assert lock_restaurant().pk == 1


# --- Opening hours ------------------------------------------------------------------


def test_migrations_seed_fourteen_service_rows_with_monday_closed():
    rows = Availability.objects.all()
    assert rows.count() == 14
    assert not rows.filter(weekday=0, is_enabled=True).exists()
    assert rows.filter(is_enabled=True).count() == 12
    lunch = rows.get(weekday=1, service=Service.LUNCH)
    dinner = rows.get(weekday=6, service=Service.DINNER)
    assert (lunch.opening_time, lunch.closing_time) == (T(13), T(16, 30))
    assert (dinner.opening_time, dinner.closing_time) == (T(20), T(23, 30))


def test_availability_constraints():
    assert_integrity_error(
        lambda: Availability.objects.create(
            weekday=1, service=Service.LUNCH, opening_time=T(12), closing_time=T(15)
        )
    )
    assert_integrity_error(
        lambda: Availability.objects.filter(weekday=1, service=Service.LUNCH).update(
            opening_time=T(17), closing_time=T(16)
        )
    )
    assert_integrity_error(lambda: Availability.objects.filter(weekday=1).update(weekday=7))
    assert_integrity_error(
        lambda: Availability.objects.filter(weekday=1, service=Service.LUNCH).update(
            service="BRUNCH"
        )
    )


def test_seeded_schedule_is_structurally_valid():
    validate_schedule(current_schedule(), duration_minutes=90)


def _edit(rows, weekday, service, **changes):
    return [
        replace(r, **changes) if (r.weekday, r.service) == (weekday, service) else r for r in rows
    ]


def test_schedule_rejects_overlapping_services():
    rows = _edit(current_schedule(), 2, Service.DINNER, opening_time=T(16))
    with pytest.raises(ApiError) as exc:
        validate_schedule(rows, 90)
    assert exc.value.error_code == "validation_error"
    assert "2.DINNER" in exc.value.fields


def test_schedule_allows_overlap_when_one_service_disabled():
    rows = _edit(current_schedule(), 2, Service.DINNER, opening_time=T(16), is_enabled=False)
    validate_schedule(rows, 90)


def test_schedule_rejects_crossing_midnight():
    rows = _edit(current_schedule(), 5, Service.DINNER, closing_time=T(0, 30))
    with pytest.raises(ApiError) as exc:
        validate_schedule(rows, 90)
    assert "5.DINNER" in exc.value.fields


def test_schedule_rejects_enabled_service_shorter_than_duration():
    rows = _edit(current_schedule(), 3, Service.LUNCH, closing_time=T(14))
    with pytest.raises(ApiError) as exc:
        validate_schedule(rows, 90)
    assert "3.LUNCH" in exc.value.fields
    validate_schedule(rows, 60)


def test_schedule_requires_one_row_per_day_and_service():
    rows = current_schedule()[:-1]
    with pytest.raises(ApiError):
        validate_schedule(rows, 90)


def test_service_windows_respect_weekday_and_closures():
    assert service_windows(MONDAY) == []
    windows = service_windows(TUESDAY)
    assert [(w.service, w.opening_time, w.closing_time) for w in windows] == [
        (Service.LUNCH, T(13), T(16, 30)),
        (Service.DINNER, T(20), T(23, 30)),
    ]
    Closure.objects.create(date=TUESDAY, reason="Inventario")
    assert service_windows(TUESDAY) == []


def test_closure_date_is_unique():
    Closure.objects.create(date=TUESDAY, reason="Inventario")
    assert_integrity_error(lambda: Closure.objects.create(date=TUESDAY, reason="Otro"))


# --- Tables -------------------------------------------------------------------------


def test_table_code_is_normalized_on_save():
    table = Table.objects.create(code="  m13 ", capacity=2, zone=Zone.TERRACE)
    assert table.code == "M13"


def test_table_constraints():
    Table.objects.create(code="M20", capacity=4, zone=Zone.INTERIOR)
    assert_integrity_error(lambda: Table.objects.create(code="M20", capacity=2, zone=Zone.INTERIOR))
    assert_integrity_error(lambda: Table.objects.create(code="M21", capacity=3, zone=Zone.INTERIOR))
    assert_integrity_error(lambda: Table.objects.create(code="M22", capacity=2, zone="ROOFTOP"))
    assert_integrity_error(lambda: Table.objects.filter(code="M20").update(code="m20"))
    assert_integrity_error(lambda: Table.objects.filter(code="M20").update(code=""))


# --- Seed (T24) ---------------------------------------------------------------------


def test_seed_demo_is_idempotent_and_matches_agreed_layout():
    call_command("seed_demo", stdout=open("/dev/null", "w"))  # noqa: SIM115
    call_command("seed_demo", stdout=open("/dev/null", "w"))  # noqa: SIM115

    assert Table.objects.count() == 12
    assert active_capacity() == 44
    assert Table.objects.filter(zone=Zone.INTERIOR).count() == 8
    assert Table.objects.filter(zone=Zone.TERRACE).count() == 4
    assert {(t.code, t.capacity, t.zone) for t in Table.objects.all()} == set(DEMO_TABLES)
    assert Availability.objects.count() == 14
    assert RestaurantSettings.objects.count() == 1


def test_seed_demo_does_not_overwrite_existing_tables():
    Table.objects.create(code="M01", capacity=6, zone=Zone.INTERIOR, is_active=False)
    call_command("seed_demo", stdout=open("/dev/null", "w"))  # noqa: SIM115

    m01 = Table.objects.get(code="M01")
    assert (m01.capacity, m01.is_active) == (6, False)
    assert Table.objects.count() == 12
    assert active_capacity() == 44 - 2


def test_active_capacity_ignores_inactive_tables():
    assert active_capacity() == 0
    Table.objects.create(code="A1", capacity=4, zone=Zone.INTERIOR)
    Table.objects.create(code="A2", capacity=6, zone=Zone.INTERIOR, is_active=False)
    assert active_capacity() == 4


def test_public_restaurant_returns_only_brand_and_contact(api, db):
    response = api.get("/api/public/restaurant/")
    assert response.status_code == 200
    assert response.json() == {
        "name": "Casa Oliva",
        "address": "Calle Mayor 14, Madrid",
        "phone": "910 000 000",
        "email": "reservas@casaoliva.example",
    }
    assert send(api, "post", "/api/public/restaurant/").status_code == 405


def test_admin_updates_contact_and_portal_reflects_it(admin_client, make_table):
    make_table(capacity=4), make_table("M02", capacity=6, is_active=False)
    body = admin_client.get("/api/settings/").json()
    assert (body["name"], body["cuisine"], body["capacity"]) == (
        "Casa Oliva",
        "Mediterránea contemporánea",
        4,
    )
    response = send(admin_client, "patch", "/api/settings/", {"phone": "+34 911 222 333"})
    assert response.json()["phone"] == "+34 911 222 333"
    assert admin_client.get("/api/public/restaurant/").json()["phone"] == "+34 911 222 333"
    settings = get_settings()
    assert (settings.address, settings.reservation_duration_minutes) == (
        "Calle Mayor 14, Madrid",
        90,
    )


@pytest.mark.parametrize(
    "changes",
    [
        {"name": "Otro"},
        {"capacity": 100},
        {"cuisine": "Otra"},
        {"reservation_duration_minutes": 60},
        {"phone": "abc"},
        {"email": "x"},
        {"address": ""},
    ],
)
def test_contact_rejects_fixed_or_invalid_data(admin_client, changes):
    assert send(admin_client, "patch", "/api/settings/", changes).status_code == 400
    assert get_settings().phone == "910 000 000"


def test_staff_reads_settings_but_cannot_edit(staff_client):
    assert staff_client.get("/api/settings/").status_code == 200
    denied = send(staff_client, "patch", "/api/settings/", {"phone": "911222333"})
    assert (denied.status_code, denied.json()["code"]) == (403, "permission_denied")
    staff_client.logout()
    assert staff_client.get("/api/settings/").status_code == 403


def test_seed_demo_bookings_are_future_valid_and_idempotent(frozen):
    for _ in range(2):
        call_command("seed_demo", "--bookings", stdout=open("/dev/null", "w"))  # noqa: SIM115
    bookings = list(Booking.objects.select_related("table"))
    # 14 days from Tuesday include two closed Mondays.
    assert len({local(b.start_at).date() for b in bookings}) == 12
    count = len(bookings)
    assert count > 50
    assert all(b.start_at >= frozen.value and b.guests <= b.table.capacity for b in bookings)
    assert all(b.customer_email.endswith("@example.invalid") for b in bookings)
    assert IdempotencyRecord.objects.count() == count
