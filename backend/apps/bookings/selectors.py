"""Read-only queries for the booking list, calendar and floor plan."""

import datetime
from collections import defaultdict

from django.db.models import Q

from apps.core import clock
from apps.restaurant.models import Table
from apps.restaurant.services import service_windows, windows_by_date

from .models import BLOCKING_STATUSES, Booking, Status
from .services import day_bounds, local, to_aware

MAX_UPCOMING_PER_TABLE = 5

SEARCH_FIELDS = (
    "reference",
    "series__reference",
    "customer_name",
    "customer_email",
    "customer_phone",
)


def _filtered(filters: dict):
    bookings = Booking.objects.select_related("table", "series")
    for param, lookup in (("table", "table_id"), ("zone", "table__zone"), ("status", "status")):
        if param in filters:
            bookings = bookings.filter(**{lookup: filters[param]})
    return bookings


def list_bookings(filters: dict):
    bookings = _filtered(filters)
    if "date" in filters:
        start, end = day_bounds(filters["date"])
        bookings = bookings.filter(start_at__gte=start, start_at__lt=end)
    if search := filters.get("search"):
        condition = Q()
        for field in SEARCH_FIELDS:
            condition |= Q(**{f"{field}__icontains": search})
        bookings = bookings.filter(condition)
    return bookings.order_by("-start_at", "-id")


def calendar(query: dict) -> tuple[list[Booking], list[dict]]:
    """Bookings and closed periods of [start, end) in local dates."""
    start, end = query["start"], query["end"]
    windows = windows_by_date(start, end)
    range_start, _ = day_bounds(start)
    range_end, _ = day_bounds(end)
    bookings = _filtered(query).filter(start_at__lt=range_end, end_at__gt=range_start)
    if "status" not in query:
        bookings = bookings.exclude(status__in=[Status.CANCELLED, Status.NO_SHOW])
    bookings = list(bookings.order_by("start_at", "id"))
    if service := query.get("service"):

        def in_service(booking) -> bool:
            begins = local(booking.start_at)
            return any(
                window.service == service
                and window.opening_time <= begins.time() < window.closing_time
                for window in windows.get(begins.date(), [])
            )

        bookings = [booking for booking in bookings if in_service(booking)]
    return bookings, [period for date in windows for period in _closed(date, windows[date])]


def _closed(date: datetime.date, windows) -> list[dict]:
    """Complement of the opening windows within one civil day."""
    day_start, day_end = day_bounds(date)
    edges = [day_start]
    for window in windows:
        edges += [to_aware(date, window.opening_time), to_aware(date, window.closing_time)]
    edges.append(day_end)
    return [
        {
            "start_at": local(begin).isoformat(),
            "end_at": local(finish).isoformat(),
            "full_day": not windows,
        }
        for begin, finish in zip(edges[::2], edges[1::2], strict=True)
        if begin < finish
    ]


# --- Table state at an instant (BR11), shared by floor plan and dashboard -------------


def resolve_instant(query: dict) -> datetime.datetime:
    """Requested local date and time; each missing part comes from the current moment."""
    now = local(clock.now())
    date = query.get("date", now.date())
    return local(to_aware(date, query.get("time", now.time().replace(second=0, microsecond=0))))


def is_closed(at: datetime.datetime) -> bool:
    at = local(at)
    return not any(
        window.opening_time <= at.time() < window.closing_time
        for window in service_windows(at.date())
    )


def table_states(tables: list[Table], at: datetime.datetime) -> dict[int, tuple[str, Booking]]:
    """``{table_id: (state, current booking or None)}`` for start <= at < end."""
    current = {
        booking.table_id: booking
        for booking in Booking.objects.select_related("table").filter(
            table__in=tables, status__in=BLOCKING_STATUSES, start_at__lte=at, end_at__gt=at
        )
    }
    states = {}
    for table in tables:
        booking = current.get(table.id)
        if not table.is_active:
            state = "DISABLED"
        elif booking is None:
            state = "AVAILABLE"
        elif booking.status == Status.IN_PROGRESS:
            state = "OCCUPIED"
        else:
            state = "RESERVED"
        states[table.id] = (state, booking)
    return states


def count_states(states: dict[int, tuple[str, Booking]]) -> dict[str, int]:
    found = [state for state, _ in states.values()]
    return {
        name.lower(): found.count(name)
        for name in ("AVAILABLE", "RESERVED", "OCCUPIED", "DISABLED")
    }


def floor_plan(query: dict) -> dict:
    at = resolve_instant(query)
    now = clock.now()
    tables = Table.objects.all()
    if "zone" in query:
        tables = tables.filter(zone=query["zone"])
    tables = list(tables)
    states = table_states(tables, at)

    upcoming = defaultdict(list)
    for booking in (
        Booking.objects.select_related("table")
        .filter(table__in=tables, status__in=[Status.PENDING, Status.CONFIRMED], start_at__gt=now)
        .order_by("start_at", "id")
    ):
        if (
            booking != states[booking.table_id][1]
            and len(upcoming[booking.table_id]) < MAX_UPCOMING_PER_TABLE
        ):
            upcoming[booking.table_id].append(booking)

    return {
        "at": at,
        "closed": is_closed(at),
        "counts": count_states(states),
        "tables": [(table, *states[table.id], upcoming[table.id]) for table in tables],
        "overdue": Booking.objects.select_related("table")
        .filter(table__in=tables, status=Status.IN_PROGRESS, end_at__lte=now)
        .order_by("end_at", "id"),
    }
