"""Normalized API errors: {"code", "message", "fields", "details"} (docs/api-contract.md)."""

import logging

from django.core.exceptions import PermissionDenied as DjangoPermissionDenied
from django.db import OperationalError
from django.http import Http404
from rest_framework import exceptions
from rest_framework.response import Response
from rest_framework.views import exception_handler

logger = logging.getLogger(__name__)

DEFAULT_MESSAGES = {
    "validation_error": "Revisa los datos introducidos.",
    "not_authenticated": "Inicia sesión para continuar.",
    "permission_denied": "No tienes permiso para realizar esta acción.",
    "csrf_failed": "La sesión de seguridad ha caducado. Recarga la página e inténtalo de nuevo.",
    "not_found": "No se ha encontrado el recurso solicitado.",
    "rate_limited": "Demasiados intentos. Espera un momento e inténtalo de nuevo.",
    "method_not_allowed": "Operación no permitida.",
    "booking_conflict": "Ya no hay una mesa disponible para ese horario.",
    "stale_version": "La reserva ha cambiado. Recárgala y revisa los datos.",
    "invalid_transition": "La acción no está permitida en el estado actual de la reserva.",
    "series_conflict": "Alguna fecha de la serie no está disponible. No se ha creado ninguna.",
    "idempotency_conflict": "Esta solicitud ya se envió con otros datos.",
    "table_conflict": "Hay reservas activas afectadas por el cambio de la mesa.",
    "schedule_conflict": "Hay reservas activas afectadas por el cambio de horario.",
    "service_unavailable": "Servicio no disponible temporalmente. Inténtalo de nuevo.",
    "server_error": "Se ha producido un error inesperado.",
}


class ApiError(exceptions.APIException):
    """Domain/API error with an explicit normalized code."""

    def __init__(
        self, code, message=None, status_code=400, fields=None, details=None, headers=None
    ):
        self.status_code = status_code
        self.headers = headers
        self.error_code = code
        self.fields = fields or {}
        self.details = details or {}
        super().__init__(detail=message or DEFAULT_MESSAGES.get(code, ""), code=code)


def error_response(code, status_code, message=None, fields=None, details=None, headers=None):
    body = {
        "code": code,
        "message": message or DEFAULT_MESSAGES.get(code, ""),
        "fields": fields or {},
        "details": details or {},
    }
    return Response(body, status=status_code, headers=headers)


def _code_for(exc):
    if isinstance(exc, exceptions.NotAuthenticated | exceptions.AuthenticationFailed):
        return "not_authenticated"
    if isinstance(exc, exceptions.PermissionDenied):
        detail = str(exc.detail)
        return "csrf_failed" if detail.startswith("CSRF Failed") else "permission_denied"
    if isinstance(exc, exceptions.ValidationError | exceptions.ParseError):
        return "validation_error"
    if isinstance(exc, exceptions.NotFound):
        return "not_found"
    if isinstance(exc, exceptions.Throttled):
        return "rate_limited"
    if isinstance(exc, exceptions.MethodNotAllowed):
        return "method_not_allowed"
    return "server_error"


def api_exception_handler(exc, context):
    if isinstance(exc, Http404):
        exc = exceptions.NotFound()
    elif isinstance(exc, DjangoPermissionDenied):
        exc = exceptions.PermissionDenied()

    if isinstance(exc, OperationalError):
        logger.error("Database unavailable", exc_info=exc)
        return error_response("service_unavailable", 503)

    response = exception_handler(exc, context)
    if response is None:
        return None  # Unhandled: Django returns a generic 500 without traces (DEBUG=False).

    if isinstance(exc, ApiError):
        return error_response(
            exc.error_code,
            exc.status_code,
            str(exc.detail),
            exc.fields,
            exc.details,
            exc.headers,
        )

    code = _code_for(exc)
    fields = {}
    if code == "validation_error" and isinstance(exc.detail, dict):
        fields = {
            k: [str(m) for m in (v if isinstance(v, list) else [v])] for k, v in exc.detail.items()
        }
    headers = {}
    if "Retry-After" in response:
        headers["Retry-After"] = response["Retry-After"]
    return error_response(code, response.status_code, fields=fields, headers=headers or None)
