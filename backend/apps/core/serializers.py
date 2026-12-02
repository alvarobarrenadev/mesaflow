"""Shared request validation helpers."""

import re

from rest_framework import serializers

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


def validate_phone(value: str) -> str:
    digits = sum(char.isdigit() for char in value)
    if not PHONE_PATTERN.match(value) or not 7 <= digits <= 15:
        raise serializers.ValidationError("Introduce un teléfono válido.")
    return value


def validated(serializer_class, data, **kwargs) -> dict:
    serializer = serializer_class(data=data, **kwargs)
    serializer.is_valid(raise_exception=True)
    return dict(serializer.validated_data)
