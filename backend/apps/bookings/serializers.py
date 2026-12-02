from rest_framework import serializers

from apps.core.serializers import StrictSerializer, validate_phone
from apps.restaurant.models import Service, Zone

from .models import (
    MAX_GUESTS,
    MAX_OCCURRENCES,
    MIN_GUESTS,
    MIN_OCCURRENCES,
    Booking,
    Status,
)
from .services import Occurrence, allowed_actions, local

MAX_CALENDAR_DAYS = 42


class AvailabilityQuery(serializers.Serializer):
    date = serializers.DateField()
    guests = serializers.IntegerField(min_value=MIN_GUESTS, max_value=MAX_GUESTS)
    exclude_booking_id = serializers.IntegerField(min_value=1, required=False)


class InstantQuery(serializers.Serializer):
    date = serializers.DateField(required=False)
    time = serializers.TimeField(input_formats=["%H:%M"], required=False)


class FloorPlanQuery(InstantQuery):
    zone = serializers.ChoiceField(choices=Zone.choices, required=False)


class BookingFilters(serializers.Serializer):
    table = serializers.IntegerField(min_value=1, required=False)
    zone = serializers.ChoiceField(choices=Zone.choices, required=False)
    status = serializers.ChoiceField(choices=Status.choices, required=False)


class BookingListQuery(BookingFilters):
    search = serializers.CharField(max_length=254, required=False, allow_blank=True)
    date = serializers.DateField(required=False)


class CalendarQuery(BookingFilters):
    """Local dates, end exclusive."""

    start = serializers.DateField()
    end = serializers.DateField()
    service = serializers.ChoiceField(choices=Service.choices, required=False)

    def validate(self, attrs):
        days = (attrs["end"] - attrs["start"]).days
        if not 1 <= days <= MAX_CALENDAR_DAYS:
            raise serializers.ValidationError(
                {"end": [f"El rango debe tener entre 1 y {MAX_CALENDAR_DAYS} días."]}
            )
        return attrs


class PublicBookingSerializer(StrictSerializer):
    date = serializers.DateField()
    time = serializers.TimeField(input_formats=["%H:%M"])
    guests = serializers.IntegerField(min_value=MIN_GUESTS, max_value=MAX_GUESTS)
    customer_name = serializers.CharField(max_length=120)
    customer_email = serializers.EmailField(max_length=254)
    customer_phone = serializers.CharField(max_length=32)
    notes = serializers.CharField(max_length=500, allow_blank=True, default="")

    def validate_customer_phone(self, value):
        return validate_phone(value)


class StaffBookingSerializer(PublicBookingSerializer):
    table_id = serializers.IntegerField(min_value=1, allow_null=True, default=None)
    status = serializers.ChoiceField(
        choices=[Status.PENDING, Status.CONFIRMED], default=Status.CONFIRMED
    )


class SeriesSerializer(StaffBookingSerializer):
    occurrence_count = serializers.IntegerField(
        min_value=MIN_OCCURRENCES, max_value=MAX_OCCURRENCES
    )


class SeriesPreviewSerializer(SeriesSerializer):
    """Contact data is accepted but not needed to check the dates."""

    customer_name = serializers.CharField(required=False, allow_blank=True)
    customer_email = serializers.CharField(required=False, allow_blank=True)
    customer_phone = serializers.CharField(required=False, allow_blank=True)

    def validate_customer_phone(self, value):
        return value


class BookingUpdateSerializer(PublicBookingSerializer):
    """Use with partial=True; ``version`` is still mandatory."""

    table_id = serializers.IntegerField(min_value=1, allow_null=True)
    version = serializers.IntegerField(min_value=1)

    def validate(self, attrs):
        if "version" not in attrs:
            raise serializers.ValidationError({"version": ["Este campo es obligatorio."]})
        return attrs


class VersionSerializer(StrictSerializer):
    version = serializers.IntegerField(min_value=1)


def availability_payload(result: dict, *, staff: bool) -> dict:
    slots = []
    for item in result["slots"]:
        slot = item["slot"]
        entry = {
            "time": f"{local(slot.start_at):%H:%M}",
            "end_time": f"{local(slot.end_at):%H:%M}",
            "service": slot.service,
            "available": item["reason"] is None,
        }
        if item["reason"]:
            entry["reason"] = item["reason"]
        if staff:
            entry["available_tables"] = [table_summary(table) for table in item["tables"]]
        slots.append(entry)
    return {**result, "date": result["date"].isoformat(), "slots": slots}


def table_summary(table) -> dict:
    return {"id": table.id, "code": table.code, "capacity": table.capacity, "zone": table.zone}


def series_preview(plan: list[Occurrence], time) -> dict:
    occurrences = []
    for item in plan:
        entry = {
            "date": item.date.isoformat(),
            "time": f"{time:%H:%M}",
            "available": item.reason is None,
        }
        if item.reason:
            entry["reason"] = item.reason
        else:
            entry["table"] = table_summary(item.table)
        occurrences.append(entry)
    return {"valid": all(item["available"] for item in occurrences), "occurrences": occurrences}


def _iso(value):
    return local(value).isoformat() if value else None


def booking_event(booking: Booking) -> dict:
    return {
        "id": booking.id,
        "reference": booking.reference,
        "customer_name": booking.customer_name,
        "guests": booking.guests,
        "table": table_summary(booking.table),
        "status": booking.status,
        "start_at": _iso(booking.start_at),
        "end_at": _iso(booking.end_at),
    }


def floor_plan_payload(plan: dict) -> dict:
    return {
        "date": plan["at"].date().isoformat(),
        "time": f"{plan['at']:%H:%M}",
        "closed": plan["closed"],
        "counts": plan["counts"],
        "tables": [
            {
                **table_summary(table),
                "is_active": table.is_active,
                "state": state,
                "current_booking": current and booking_event(current),
                "upcoming": [booking_event(booking) for booking in upcoming],
            }
            for table, state, current, upcoming in plan["tables"]
        ],
        "overdue_in_progress": [booking_event(booking) for booking in plan["overdue"]],
    }


def dashboard_payload(data: dict) -> dict:
    return {
        **{name: value for name, value in data.items() if name != "at"},
        "date": data["at"].date().isoformat(),
        "time": f"{data['at']:%H:%M}",
        "hourly": [
            {"time": f"{local(start):%H:%M}", "count": count}
            for start, count in data["hourly"].items()
        ],
        # A null service groups bookings outside the current opening hours.
        "services": [
            {"service": service, "count": len(items), "guests": sum(b.guests for b in items)}
            for service, items in data["services"].items()
        ],
        "upcoming": [booking_event(booking) for booking in data["upcoming"]],
    }


def booking_detail(booking: Booking) -> dict:
    return {
        "id": booking.id,
        "reference": booking.reference,
        "customer_name": booking.customer_name,
        "customer_email": booking.customer_email,
        "customer_phone": booking.customer_phone,
        "guests": booking.guests,
        "start_at": _iso(booking.start_at),
        "end_at": _iso(booking.end_at),
        "table": table_summary(booking.table),
        "origin": booking.origin,
        "status": booking.status,
        "notes": booking.notes,
        "series": booking.series
        and {
            "id": booking.series.id,
            "reference": booking.series.reference,
            "occurrence_index": booking.occurrence_index,
            "occurrence_count": booking.series.occurrence_count,
        },
        "arrived_at": _iso(booking.arrived_at),
        "completed_at": _iso(booking.completed_at),
        "created_at": _iso(booking.created_at),
        "updated_at": _iso(booking.updated_at),
        "version": booking.version,
        "allowed_actions": allowed_actions(booking),
    }
