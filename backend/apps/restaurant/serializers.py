import re

from rest_framework import serializers

from apps.core.serializers import StrictSerializer, validate_phone

from .models import (
    RESTAURANT_CUISINE,
    RESTAURANT_NAME,
    TABLE_CODE_PATTERN,
    BookingInterval,
    Capacity,
    ReservationDuration,
    Service,
    Zone,
    normalize_table_code,
)


class TableSerializer(StrictSerializer):
    code = serializers.CharField(max_length=12)
    capacity = serializers.ChoiceField(choices=Capacity.choices)
    zone = serializers.ChoiceField(choices=Zone.choices)
    is_active = serializers.BooleanField(default=True)

    def validate_code(self, value):
        code = normalize_table_code(value)
        if not re.fullmatch(TABLE_CODE_PATTERN, code):
            raise serializers.ValidationError("Usa solo letras sin tilde, números y guiones.")
        return code


class ScheduleRowSerializer(StrictSerializer):
    weekday = serializers.IntegerField(min_value=0, max_value=6)
    service = serializers.ChoiceField(choices=Service.choices)
    is_enabled = serializers.BooleanField()
    opening_time = serializers.TimeField(input_formats=["%H:%M"])
    closing_time = serializers.TimeField(input_formats=["%H:%M"])


class HoursSerializer(StrictSerializer):
    days = ScheduleRowSerializer(many=True, min_length=14, max_length=14)
    reservation_duration_minutes = serializers.ChoiceField(choices=ReservationDuration.choices)
    booking_interval_minutes = serializers.ChoiceField(choices=BookingInterval.choices)


class ClosureSerializer(StrictSerializer):
    date = serializers.DateField()
    reason = serializers.CharField(max_length=120)


class ContactSerializer(StrictSerializer):
    address = serializers.CharField(max_length=200)
    phone = serializers.CharField(max_length=32)
    email = serializers.EmailField(max_length=254)

    def validate_phone(self, value):
        return validate_phone(value)


def contact_payload(settings) -> dict:
    return {
        "name": RESTAURANT_NAME,
        "address": settings.address,
        "phone": settings.phone,
        "email": settings.email,
    }


def settings_payload(settings, capacity: int) -> dict:
    """Contact plus fixed or derived data, which is never editable."""
    return {**contact_payload(settings), "cuisine": RESTAURANT_CUISINE, "capacity": capacity}


def table_payload(table) -> dict:
    return {
        "id": table.id,
        "code": table.code,
        "capacity": table.capacity,
        "zone": table.zone,
        "is_active": table.is_active,
    }


def closure_payload(closure) -> dict:
    return {"id": closure.id, "date": closure.date.isoformat(), "reason": closure.reason}


def hours_payload(settings, rows) -> dict:
    return {
        "days": [
            {
                "weekday": row.weekday,
                "service": row.service,
                "is_enabled": row.is_enabled,
                "opening_time": f"{row.opening_time:%H:%M}",
                "closing_time": f"{row.closing_time:%H:%M}",
            }
            for row in rows
        ],
        "reservation_duration_minutes": settings.reservation_duration_minutes,
        "booking_interval_minutes": settings.booking_interval_minutes,
    }
