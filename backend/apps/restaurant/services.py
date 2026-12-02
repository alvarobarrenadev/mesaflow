"""Configuration services shared by the booking engine (004) and admin screens (009).

Contract for 004:
- ``lock_restaurant()`` must be the first statement inside ``transaction.atomic()`` of
  every write that changes availability (BR05: singleton -> rest, avoids deadlocks).
- ``service_windows(local_date)`` returns the enabled services of a non-closed day;
  slot generation (BR02) iterates over them with the current duration/interval.
- ``validate_schedule(rows, duration)`` is the structural check; the "no active future
  booking left outside" check (BR09) is added by 004/009 on top of it.
"""

import datetime
from collections.abc import Iterable
from dataclasses import dataclass

from django.db import transaction
from django.db.models import Sum

from apps.core.exceptions import ApiError

from .models import SETTINGS_PK, Availability, Closure, RestaurantSettings, Service, Table

SERVICE_ORDER = (Service.LUNCH, Service.DINNER)


def get_settings() -> RestaurantSettings:
    return RestaurantSettings.objects.get(pk=SETTINGS_PK)


def lock_restaurant() -> RestaurantSettings:
    """Acquire the availability mutex (row lock on the settings singleton)."""
    if not transaction.get_connection().in_atomic_block:
        raise RuntimeError("lock_restaurant() must run inside transaction.atomic().")
    return RestaurantSettings.objects.select_for_update().get(pk=SETTINGS_PK)


@dataclass(frozen=True)
class ServiceWindow:
    service: str
    opening_time: datetime.time
    closing_time: datetime.time


def windows_by_date(
    start: datetime.date, end: datetime.date
) -> dict[datetime.date, list[ServiceWindow]]:
    """Enabled services of every civil date in [start, end); empty list on closed days."""
    closed = set(
        Closure.objects.filter(date__gte=start, date__lt=end).values_list("date", flat=True)
    )
    weekly: dict[int, list[ServiceWindow]] = {}
    for row in Availability.objects.filter(is_enabled=True).order_by("opening_time"):
        weekly.setdefault(row.weekday, []).append(
            ServiceWindow(row.service, row.opening_time, row.closing_time)
        )
    dates = (start + datetime.timedelta(days=i) for i in range((end - start).days))
    return {date: [] if date in closed else weekly.get(date.weekday(), []) for date in dates}


def service_windows(local_date: datetime.date) -> list[ServiceWindow]:
    """Enabled services for a civil date, empty if the day has an exceptional closure."""
    return windows_by_date(local_date, local_date + datetime.timedelta(days=1))[local_date]


def active_capacity() -> int:
    """Derived seating capacity (no stored field): sum of active tables."""
    return Table.objects.filter(is_active=True).aggregate(total=Sum("capacity"))["total"] or 0


@dataclass(frozen=True)
class ScheduleRow:
    weekday: int
    service: str
    is_enabled: bool
    opening_time: datetime.time
    closing_time: datetime.time


def _minutes(value: datetime.time) -> int:
    return value.hour * 60 + value.minute


def validate_schedule(rows: Iterable[ScheduleRow], duration_minutes: int) -> None:
    """Structural validation of a full weekly schedule (BR09, F07).

    Raises ApiError(validation_error) with one message per offending row key
    ``"<weekday>.<service>"``. Rules: exactly one row per weekday and service; same-day
    services (opening < closing); an enabled service fits at least one reservation;
    enabled lunch ends before enabled dinner starts on the same day.
    """
    rows = list(rows)
    errors: dict[str, list[str]] = {}

    def add(row: ScheduleRow, message: str) -> None:
        errors.setdefault(f"{row.weekday}.{row.service}", []).append(message)

    keys = [(r.weekday, r.service) for r in rows]
    expected = {(day, service) for day in range(7) for service in SERVICE_ORDER}
    if len(keys) != len(set(keys)) or set(keys) != expected:
        raise ApiError(
            "validation_error",
            "El horario debe incluir un turno de comida y uno de cena por cada día.",
        )

    for row in rows:
        if row.opening_time >= row.closing_time:
            add(row, "La apertura debe ser anterior al cierre (sin pasar de medianoche).")
        elif row.is_enabled and (
            _minutes(row.closing_time) - _minutes(row.opening_time) < duration_minutes
        ):
            add(row, f"El turno debe durar al menos {duration_minutes} minutos.")

    by_day: dict[int, dict[str, ScheduleRow]] = {}
    for row in rows:
        by_day.setdefault(row.weekday, {})[row.service] = row
    for services in by_day.values():
        lunch, dinner = services[Service.LUNCH], services[Service.DINNER]
        if lunch.is_enabled and dinner.is_enabled and lunch.closing_time > dinner.opening_time:
            add(dinner, "La cena no puede empezar antes de que termine la comida.")

    if errors:
        raise ApiError("validation_error", fields=errors)


def current_schedule() -> list[ScheduleRow]:
    return [
        ScheduleRow(r.weekday, r.service, r.is_enabled, r.opening_time, r.closing_time)
        for r in Availability.objects.all()
    ]
