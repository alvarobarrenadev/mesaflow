from rest_framework.permissions import BasePermission

from .roles import ROLE_ADMIN, user_role


def _role(request):
    # Cache per request: views may check permissions more than once.
    if not hasattr(request, "_mesaflow_role"):
        request._mesaflow_role = user_role(request.user)
    return request._mesaflow_role


class IsRestaurantStaff(BasePermission):
    """Authenticated, active and member of a restaurant group (staff or admin)."""

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        return _role(request) is not None


class IsRestaurantAdmin(BasePermission):
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        return _role(request) == ROLE_ADMIN


def request_role(request):
    return _role(request)
