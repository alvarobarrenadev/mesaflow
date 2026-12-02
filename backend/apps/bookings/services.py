"""Booking engine: availability, assignment, creation, editing and state transitions.

Every write runs inside ``availability_write()``: transaction + settings mutex (BR05).
The GiST constraint protects the table even from writes that skip these services.
"""

import datetime
import hashlib
import json
from contextlib import contextmanager
from dataclasses import dataclass

from django.db import IntegrityError, transaction
from django.db.models import Q
from django.utils import timezone

from apps.core import clock
from apps.core.exceptions import ApiError
from apps.restaurant.models import Table
from apps.restaurant.services import get_settings, lock_restaurant, service_windows

from .models import (
    BLOCKING_STATUSES,
    NO_OVERLAP_CONSTRAINT,
    Booking,
    IdempotencyRecord,
    Origin,
    RecurringBooking,
    Status,
)

PUBLIC_HORIZON_DAYS = 30
STAFF_HORIZON_DAYS = 90
CONTACT_FIELDS = ("customer_name", "customer_email", "customer_phone", "notes")


# --- Time helpers (BR01) ------------------------------------------------------------


def to_aware(date: datetime.date, time: datetime.time) -> datetime.datetime:
    """Civil restaurant time to an aware datetime; rejects DST gaps and ambiguities."""
    naive = datetime.datetime.combine(date, time)
    tz = timezone.get_default_timezone()
    first, second = naive.replace(tzinfo=tz, fold=0), naive.replace(tzinfo=tz, fold=1)
    if first.utcoffset() != second.utcoffset():
        raise ApiError(
            "validation_error",
            fields={"time": ["Esa hora no es válida por el cambio de hora."]},
        )
    return first.astimezone(datetime.UTC)


def local(value: datetime.datetime) -> datetime.datetime:
    return timezone.localtime(value, timezone.get_default_timezone())


def day_bounds(date: datetime.date) -> tuple[datetime.datetime, datetime.datetime]:
    midnight = datetime.time.min
    return to_aware(date, midnight), to_aware(date + datetime.timedelta(days=1), midnight)


def check_horizon(date: datetime.date, horizon_days: int) -> None:
    today = local(clock.now()).date()
    if date < today:
        raise ApiError("validation_error", fields={"date": ["La fecha ya ha pasado."]})
    if date > today + datetime.timedelta(days=horizon_days):
        raise ApiError(
            "validation_error",
            fields={"date": [f"Solo se puede reservar con {horizon_days} días de antelación."]},
        )


# --- Availability (BR02-BR04) -------------------------------------------------------


@dataclass(frozen=True)
class Slot:
    service: str
    start_at: datetime.datetime
    end_at: datetime.datetime


def day_slots(date: datetime.date, interval_minutes: int, duration_minutes: int) -> list[Slot]:
    """Grid of valid starts for a civil date, ignoring occupancy and current time."""
    duration = datetime.timedelta(minutes=duration_minutes)
    slots = []
    for window in service_windows(date):
        closing = to_aware(date, window.closing_time)
        start = to_aware(date, window.opening_time)
        while start + duration <= closing:
            slots.append(Slot(window.service, start, start + duration))
            start += datetime.timedelta(minutes=interval_minutes)
    return slots


def overlapping(start_at, end_at, exclude_id=None):
    """Blocking bookings overlapping the half-open interval [start_at, end_at)."""
    bookings = Booking.objects.filter(
        status__in=BLOCKING_STATUSES, start_at__lt=end_at, end_at__gt=start_at
    )
    return bookings.exclude(pk=exclude_id) if exclude_id else bookings


def candidate_tables(guests: int):
    """Active tables that fit the party, best fit first."""
    return Table.objects.filter(is_active=True, capacity__gte=guests).order_by(
        "capacity", "code", "id"
    )


def get_availability(
    date: datetime.date, guests: int, *, horizon_days: int, exclude_id: int | None = None
) -> dict:
    """Slots of a day with their free tables. A read: creation always revalidates."""
    check_horizon(date, horizon_days)
    settings = get_settings()
    now = clock.now()
    slots = day_slots(
        date, settings.booking_interval_minutes, settings.reservation_duration_minutes
    )
    tables = list(candidate_tables(guests))
    busy = list(
        overlapping(*day_bounds(date), exclude_id).values_list("table_id", "start_at", "end_at")
    )
    result = []
    for slot in slots:
        taken = {t for t, start, end in busy if start < slot.end_at and end > slot.start_at}
        free = [table for table in tables if table.id not in taken]
        if slot.start_at < now:
            reason, free = "PAST", []
        elif not tables:
            reason = "NO_CAPACITY"
        elif not free:
            reason = "FULL"
        else:
            reason = None
        result.append({"slot": slot, "reason": reason, "tables": free})
    return {
        "date": date,
        "guests": guests,
        "duration_minutes": settings.reservation_duration_minutes,
        "day_closed": not slots,
        "slots": result,
    }


def resolve_slot(date, time, settings, horizon_days: int) -> Slot:
    """Return the grid slot for a requested civil date and time, or raise 400."""
    check_horizon(date, horizon_days)
    slots = day_slots(
        date, settings.booking_interval_minutes, settings.reservation_duration_minutes
    )
    if not slots:
        raise ApiError(
            "validation_error", fields={"date": ["El restaurante está cerrado ese día."]}
        )
    start_at = to_aware(date, time)
    slot = next((s for s in slots if s.start_at == start_at), None)
    if slot is None:
        raise ApiError("validation_error", fields={"time": ["La hora no está disponible."]})
    if slot.start_at < clock.now():
        raise ApiError("validation_error", fields={"time": ["La hora ya ha pasado."]})
    return slot


def choose_table(start_at, end_at, guests, *, table_id=None, exclude_id=None) -> Table:
    """Validate the requested table (never replaced silently) or pick the best fit."""
    busy = overlapping(start_at, end_at, exclude_id).values("table_id")
    if table_id is not None:
        table = candidate_tables(guests).filter(pk=table_id).first()
        if table is None:
            raise ApiError(
                "validation_error",
                fields={"table_id": ["La mesa no está activa o no admite esos comensales."]},
            )
        if overlapping(start_at, end_at, exclude_id).filter(table=table).exists():
            raise ApiError(
                "booking_conflict", "La mesa elegida ya está reservada en ese horario.", 409
            )
        return table
    table = candidate_tables(guests).exclude(pk__in=busy).first()
    if table is None:
        raise ApiError("booking_conflict", status_code=409)
    return table


# --- Transactions and idempotency (BR05, BR10) --------------------------------------


@contextmanager
def availability_write():
    """Atomic block holding the mutex; maps the overlap constraint to a 409."""
    try:
        with transaction.atomic():
            yield lock_restaurant()
    except IntegrityError as exc:
        diag = getattr(exc.__cause__, "diag", None)
        if getattr(diag, "constraint_name", None) == NO_OVERLAP_CONSTRAINT:
            raise ApiError("booking_conflict", status_code=409) from exc
        raise


def payload_hash(data: dict) -> str:
    canonical = json.dumps(data, sort_keys=True, default=str, ensure_ascii=False)
    return hashlib.sha256(canonical.encode()).hexdigest()


def creation_snapshot(booking: Booking) -> dict:
    """Minimal creation result, without personal data or table."""
    start, end = local(booking.start_at), local(booking.end_at)
    return {
        "reference": booking.reference,
        "date": start.date().isoformat(),
        "time": f"{start:%H:%M}",
        "end_time": f"{end:%H:%M}",
        "guests": booking.guests,
        "status": booking.status,
    }


def _find_replay(scope: str, key, digest: str) -> IdempotencyRecord | None:
    record = (
        IdempotencyRecord.objects.select_related("booking", "series")
        .filter(scope=scope, key=key)
        .first()
    )
    if record and record.payload_hash != digest:
        raise ApiError("idempotency_conflict", status_code=409)
    return record


def create_booking(data: dict, *, idempotency_key, user=None) -> tuple[Booking, dict | None]:
    """Create a booking. ``user`` is None for the public portal.

    Returns ``(booking, replay)``; ``replay`` is the stored minimal response when the
    same key and payload were already processed.
    """
    public = user is None
    scope = "public_create" if public else f"staff:{user.pk}:create"
    digest = payload_hash(data)
    with availability_write() as settings:
        if record := _find_replay(scope, idempotency_key, digest):
            return record.booking, {
                **record.response_snapshot,
                "replayed": True,
                "current_status": record.booking.status,
            }
        slot = resolve_slot(
            data["date"],
            data["time"],
            settings,
            PUBLIC_HORIZON_DAYS if public else STAFF_HORIZON_DAYS,
        )
        booking = Booking.objects.create(
            table=choose_table(
                slot.start_at,
                slot.end_at,
                data["guests"],
                table_id=None if public else data.get("table_id"),
            ),
            guests=data["guests"],
            start_at=slot.start_at,
            end_at=slot.end_at,
            status=Status.CONFIRMED if public else data["status"],
            origin=Origin.ONLINE if public else Origin.MANUAL,
            created_by=user,
            **{field: data[field] for field in CONTACT_FIELDS},
        )
        IdempotencyRecord.objects.create(
            scope=scope,
            key=idempotency_key,
            payload_hash=digest,
            booking=booking,
            response_snapshot=creation_snapshot(booking),
        )
    return booking, None


# --- Weekly series (BR06) -----------------------------------------------------------


@dataclass(frozen=True)
class Occurrence:
    date: datetime.date
    slot: Slot | None = None
    table: Table | None = None
    reason: str | None = None


def plan_series(data: dict, settings) -> list[Occurrence]:
    """Evaluate every date of a series without writing.

    Closed days and occupied tables are reported per date; input that can never be booked
    (past, beyond the horizon, off-grid time, unsuitable table) raises 400.
    """
    dates = [
        data["date"] + datetime.timedelta(weeks=week) for week in range(data["occurrence_count"])
    ]
    check_horizon(dates[0], STAFF_HORIZON_DAYS)
    if dates[-1] > local(clock.now()).date() + datetime.timedelta(days=STAFF_HORIZON_DAYS):
        raise ApiError(
            "validation_error",
            fields={
                "occurrence_count": [
                    f"La última fecha supera los {STAFF_HORIZON_DAYS} días de antelación."
                ]
            },
        )
    return [_plan_occurrence(date, data, settings) for date in dates]


def _plan_occurrence(date: datetime.date, data: dict, settings) -> Occurrence:
    if not service_windows(date):
        return Occurrence(date, reason="CLOSED")
    slot = resolve_slot(date, data["time"], settings, STAFF_HORIZON_DAYS)
    try:
        table = choose_table(
            slot.start_at, slot.end_at, data["guests"], table_id=data.get("table_id")
        )
    except ApiError as exc:
        if exc.error_code != "booking_conflict":
            raise
        reason = "FULL" if candidate_tables(data["guests"]).exists() else "NO_CAPACITY"
        return Occurrence(date, slot, reason=reason)
    return Occurrence(date, slot, table)


def preview_series(data: dict) -> list[Occurrence]:
    return plan_series(data, get_settings())


def create_series(
    data: dict, *, idempotency_key, user
) -> tuple[RecurringBooking, list[Booking], dict | None]:
    """Create every occurrence or none. Returns ``(series, bookings, replay)``."""
    scope = f"staff:{user.pk}:series"
    digest = payload_hash(data)
    with availability_write() as settings:
        if record := _find_replay(scope, idempotency_key, digest):
            bookings = list(record.series.bookings.order_by("occurrence_index"))
            return (
                record.series,
                bookings,
                {
                    **record.response_snapshot,
                    "replayed": True,
                    "current_statuses": {b.reference: b.status for b in bookings},
                },
            )
        plan = plan_series(data, settings)
        conflicts = [
            {"date": item.date.isoformat(), "reason": item.reason} for item in plan if item.reason
        ]
        if conflicts:
            raise ApiError("series_conflict", status_code=409, details={"conflicts": conflicts})
        series = RecurringBooking.objects.create(
            first_date=data["date"],
            local_time=data["time"],
            occurrence_count=data["occurrence_count"],
            created_by=user,
        )
        bookings = [
            Booking.objects.create(
                table=item.table,
                guests=data["guests"],
                start_at=item.slot.start_at,
                end_at=item.slot.end_at,
                status=data["status"],
                origin=Origin.MANUAL,
                created_by=user,
                series=series,
                occurrence_index=index,
                **{field: data[field] for field in CONTACT_FIELDS},
            )
            for index, item in enumerate(plan, start=1)
        ]
        IdempotencyRecord.objects.create(
            scope=scope,
            key=idempotency_key,
            payload_hash=digest,
            series=series,
            response_snapshot={
                "series_reference": series.reference,
                "bookings": [creation_snapshot(booking) for booking in bookings],
            },
        )
    return series, bookings, None


# --- Editing and transitions (BR07) -------------------------------------------------


def _get_for_update(booking_id: int, version: int) -> Booking:
    booking = Booking.objects.select_related("table", "series").filter(pk=booking_id).first()
    if booking is None:
        raise ApiError("not_found", status_code=404)
    if booking.version != version:
        raise ApiError(
            "stale_version", status_code=409, details={"current_version": booking.version}
        )
    return booking


def can_reschedule(booking: Booking, now) -> bool:
    return booking.status in (Status.PENDING, Status.CONFIRMED) and booking.start_at >= now


def update_booking(booking_id: int, version: int, changes: dict) -> Booking:
    """Edit contact data and, while still upcoming, date, time, guests or table.

    - A new date or time uses the current duration and grid; otherwise the interval is kept.
    - An explicit ``table_id`` is validated, null reassigns, and when omitted the current
      table is kept if it is still valid.
    """
    with availability_write() as settings:
        booking = _get_for_update(booking_id, version)
        if booking.status not in BLOCKING_STATUSES:
            raise ApiError(
                "invalid_transition", "La reserva está cerrada y no se puede editar.", 409
            )
        start = local(booking.start_at)
        date = changes.get("date", start.date())
        time = changes.get("time", start.time())
        guests = changes.get("guests", booking.guests)
        moved = (date, time) != (start.date(), start.time())
        table_changed = "table_id" in changes and changes["table_id"] != booking.table_id

        if moved or table_changed or guests != booking.guests:
            if not can_reschedule(booking, clock.now()):
                raise ApiError(
                    "invalid_transition",
                    "Solo se pueden cambiar el contacto y las observaciones de esta reserva.",
                    409,
                )
            start_at, end_at = booking.start_at, booking.end_at
            if moved:
                slot = resolve_slot(date, time, settings, STAFF_HORIZON_DAYS)
                start_at, end_at = slot.start_at, slot.end_at
            booking.table = _table_for_edit(booking, changes, start_at, end_at, guests)
            booking.start_at, booking.end_at, booking.guests = start_at, end_at, guests

        for field in CONTACT_FIELDS:
            if field in changes:
                setattr(booking, field, changes[field])
        booking.version += 1
        booking.save()
    return booking


def _table_for_edit(booking, changes, start_at, end_at, guests) -> Table:
    if "table_id" in changes:
        return choose_table(
            start_at, end_at, guests, table_id=changes["table_id"], exclude_id=booking.pk
        )
    current = booking.table
    if (
        current.is_active
        and current.capacity >= guests
        and not overlapping(start_at, end_at, booking.pk).filter(table=current).exists()
    ):
        return current
    return choose_table(start_at, end_at, guests, exclude_id=booking.pk)


# action -> (allowed source statuses, target status, time condition)
TRANSITIONS = {
    "confirm": ([Status.PENDING], Status.CONFIRMED, lambda b, now: now < b.end_at),
    "arrive": (
        [Status.CONFIRMED],
        Status.IN_PROGRESS,
        lambda b, now: b.start_at <= now < b.end_at,
    ),
    "complete": ([Status.IN_PROGRESS], Status.COMPLETED, lambda b, now: True),
    "cancel": ([Status.PENDING, Status.CONFIRMED], Status.CANCELLED, lambda b, now: True),
    "no_show": (
        [Status.PENDING, Status.CONFIRMED],
        Status.NO_SHOW,
        lambda b, now: now >= b.start_at,
    ),
}


def _can_transition(booking: Booking, action: str, now) -> bool:
    sources, _, condition = TRANSITIONS[action]
    return booking.status in sources and condition(booking, now)


def allowed_actions(booking: Booking) -> list[str]:
    now = clock.now()
    actions = [action for action in TRANSITIONS if _can_transition(booking, action, now)]
    if booking.status in BLOCKING_STATUSES:
        actions.append("edit")
    if can_reschedule(booking, now):
        actions.append("reschedule")
    return actions


def transition_booking(booking_id: int, version: int, action: str) -> Booking:
    with availability_write():
        booking = _get_for_update(booking_id, version)
        now = clock.now()
        if not _can_transition(booking, action, now):
            raise ApiError("invalid_transition", status_code=409)
        booking.status = TRANSITIONS[action][1]
        if action == "arrive":
            booking.arrived_at = now
        elif action == "complete":
            booking.completed_at = now
        booking.version += 1
        booking.save()
    return booking


def active_bookings():
    """Blocking bookings that are upcoming or under way; they protect configuration."""
    return Booking.objects.filter(status__in=BLOCKING_STATUSES).filter(
        Q(end_at__gt=clock.now()) | Q(status=Status.IN_PROGRESS)
    )
