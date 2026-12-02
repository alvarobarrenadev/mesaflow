import re

from rest_framework import serializers

from apps.restaurant.models import Service, Zone

from .models import MAX_GUESTS, MIN_GUESTS, Booking, Status
from .services import allowed_actions, local

MAX_CALENDAR_DAYS = 42

PHONE_PATTERN = re.compile(r"^\+?[\d\s().-]+$", re.ASCII)


class StrictSerializer(serializers.Serializer):
    """Rejects unknown fields instead of ignoring them."""

    def to_internal_value(self, data):
        if isinstance(data, dict):
            unknown = set(data) - set(self.fields)
            if unknown:
                raise serializers.ValidationError(
                    {name: ["Campo no permitido."] for name in sorted(unknown)}
                )
        return super().to_internal_value(data)


class AvailabilityQuery(serializers.Serializer):
    date = serializers.DateField()
    guests = serializers.IntegerField(min_value=MIN_GUESTS, max_value=MAX_GUESTS)
    exclude_booking_id = serializers.IntegerField(min_value=1, required=False)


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
        digits = sum(char.isdigit() for char in value)
        if not PHONE_PATTERN.match(value) or not 7 <= digits <= 15:
            raise serializers.ValidationError("Introduce un teléfono válido.")
        return value


class StaffBookingSerializer(PublicBookingSerializer):
    table_id = serializers.IntegerField(min_value=1, allow_null=True, default=None)
    status = serializers.ChoiceField(
        choices=[Status.PENDING, Status.CONFIRMED], default=Status.CONFIRMED
    )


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
        "series": None,  # Recurring series arrive with spec 006.
        "arrived_at": _iso(booking.arrived_at),
        "completed_at": _iso(booking.completed_at),
        "created_at": _iso(booking.created_at),
        "updated_at": _iso(booking.updated_at),
        "version": booking.version,
        "allowed_actions": allowed_actions(booking),
    }
