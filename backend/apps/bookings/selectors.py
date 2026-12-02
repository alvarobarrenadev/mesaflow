"""Read-only queries for the booking list and calendar."""

import datetime

from django.db.models import Q

from apps.restaurant.services import windows_by_date

from .models import Booking, Status
from .services import day_bounds, local, to_aware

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
