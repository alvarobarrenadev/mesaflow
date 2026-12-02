"""Configuration changes guarded by active bookings (BR08, BR09).

Separate from ``services`` because these depend on the bookings app.
"""

import datetime

from apps.bookings.services import active_bookings, availability_write, day_bounds, local
from apps.core import clock
from apps.core.exceptions import ApiError

from .models import Availability, Closure, Table, normalize_table_code
from .services import ScheduleRow, validate_schedule


def _reject_if_affected(code: str, bookings) -> None:
    references = [booking.reference for booking in bookings]
    if references:
        raise ApiError(code, status_code=409, details={"references": references})


def _check_code_free(code: str, exclude_id=None) -> None:
    if Table.objects.filter(code=code).exclude(pk=exclude_id).exists():
        raise ApiError("validation_error", fields={"code": ["Ya existe una mesa con ese código."]})


def create_table(data: dict) -> Table:
    with availability_write():
        _check_code_free(normalize_table_code(data["code"]))
        return Table.objects.create(**data)


def update_table(table_id: int, changes: dict) -> Table:
    with availability_write():
        table = Table.objects.filter(pk=table_id).first()
        if table is None:
            raise ApiError("not_found", status_code=404)
        if "code" in changes:
            _check_code_free(normalize_table_code(changes["code"]), table.pk)
        affected = active_bookings().filter(table=table)
        deactivated = table.is_active and not changes.get("is_active", True)
        if deactivated or changes.get("zone", table.zone) != table.zone:
            _reject_if_affected("table_conflict", affected)
        capacity = changes.get("capacity", table.capacity)
        _reject_if_affected("table_conflict", affected.filter(guests__gt=capacity))
        for field, value in changes.items():
            setattr(table, field, value)
        table.save()
    return table


def replace_hours(rows: list[ScheduleRow], duration_minutes: int, interval_minutes: int) -> None:
    with availability_write() as settings:
        validate_schedule(rows, duration_minutes)
        windows: dict[int, list[ScheduleRow]] = {}
        for row in rows:
            if row.is_enabled:
                windows.setdefault(row.weekday, []).append(row)

        def outside(booking) -> bool:
            start, end = local(booking.start_at), local(booking.end_at)
            return not any(
                row.opening_time <= start.time() and end.time() <= row.closing_time
                for row in windows.get(start.weekday(), [])
            )

        _reject_if_affected("schedule_conflict", [b for b in active_bookings() if outside(b)])
        for row in rows:
            Availability.objects.filter(weekday=row.weekday, service=row.service).update(
                is_enabled=row.is_enabled,
                opening_time=row.opening_time,
                closing_time=row.closing_time,
            )
        # Existing bookings keep their own interval (BR09).
        settings.reservation_duration_minutes = duration_minutes
        settings.booking_interval_minutes = interval_minutes
        settings.save()


def update_contact(changes: dict) -> None:
    # Same row as the mutex: lock it so a concurrent hours change is not overwritten.
    with availability_write() as settings:
        for field, value in changes.items():
            setattr(settings, field, value)
        settings.save()


def _check_closure_date(date: datetime.date, exclude_id=None) -> None:
    if date < local(clock.now()).date():
        raise ApiError("validation_error", fields={"date": ["La fecha ya ha pasado."]})
    if Closure.objects.filter(date=date).exclude(pk=exclude_id).exists():
        raise ApiError("validation_error", fields={"date": ["Ya hay un cierre en esa fecha."]})
    start, end = day_bounds(date)
    _reject_if_affected(
        "schedule_conflict", active_bookings().filter(start_at__gte=start, start_at__lt=end)
    )


def create_closure(data: dict) -> Closure:
    with availability_write():
        _check_closure_date(data["date"])
        return Closure.objects.create(**data)


def update_closure(closure_id: int, changes: dict) -> Closure:
    with availability_write():
        closure = Closure.objects.filter(pk=closure_id).first()
        if closure is None:
            raise ApiError("not_found", status_code=404)
        if changes.get("date", closure.date) != closure.date:
            _check_closure_date(changes["date"], closure.pk)
        for field, value in changes.items():
            setattr(closure, field, value)
        closure.save()
    return closure


def delete_closure(closure_id: int) -> None:
    with availability_write():
        deleted, _ = Closure.objects.filter(pk=closure_id).delete()
        if not deleted:
            raise ApiError("not_found", status_code=404)
