from rest_framework import exceptions
from rest_framework.authentication import CSRFCheck
from rest_framework.permissions import SAFE_METHODS, BasePermission


def _dummy_get_response(request):  # pragma: no cover - never called
    return None


def enforce_csrf(request) -> None:
    """Run Django's CSRF check explicitly (DRF views are csrf_exempt)."""
    check = CSRFCheck(_dummy_get_response)
    check.process_request(request)
    reason = check.process_view(request, None, (), {})
    if reason:
        raise exceptions.PermissionDenied(f"CSRF Failed: {reason}")


class CsrfProtectedAllowAny(BasePermission):
    """Allows anonymous access but always enforces CSRF on unsafe methods.

    DRF's SessionAuthentication only enforces CSRF for authenticated users;
    anonymous writes (login, public booking) must be protected explicitly.
    """

    def has_permission(self, request, view):
        if request.method not in SAFE_METHODS:
            enforce_csrf(request._request)
        return True
