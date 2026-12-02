from rest_framework import serializers

from apps.core.serializers import StrictSerializer

from .roles import user_role


class LoginSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=150, trim_whitespace=True)
    password = serializers.CharField(max_length=128, trim_whitespace=False)


class ProfileSerializer(StrictSerializer):
    """Own profile: never username, role or password."""

    first_name = serializers.CharField(max_length=150)
    last_name = serializers.CharField(max_length=150, allow_blank=True)
    email = serializers.EmailField(max_length=254)


def user_payload(user, role: str | None = None) -> dict:
    return {
        "id": user.id,
        "username": user.username,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "email": user.email,
        "role": role or user_role(user),
    }
