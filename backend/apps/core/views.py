from django.db import connection
from django.db.utils import DatabaseError
from django.http import JsonResponse
from django.views.decorators.cache import never_cache
from django.views.defaults import page_not_found
from django.views.defaults import server_error as django_server_error
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response


@never_cache
@api_view(["GET"])
@authentication_classes([])
@permission_classes([AllowAny])
def health(request):
    """Basic status without secrets; checks that the database answers."""
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            cursor.fetchone()
        database = "ok"
    except DatabaseError:
        database = "unavailable"
    ok = database == "ok"
    return Response(
        {"status": "ok" if ok else "degraded", "database": database}, status=200 if ok else 503
    )


def _json_error(code, message, status):
    return JsonResponse(
        {"code": code, "message": message, "fields": {}, "details": {}}, status=status
    )


def not_found(request, exception=None):
    if request.path.startswith("/api/"):
        return _json_error("not_found", "No se ha encontrado el recurso solicitado.", 404)
    return page_not_found(request, exception)


def server_error(request):
    if request.path.startswith("/api/"):
        return _json_error("server_error", "Se ha producido un error inesperado.", 500)
    return django_server_error(request)
