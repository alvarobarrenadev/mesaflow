from django.utils.decorators import method_decorator
from django.views.decorators.cache import never_cache
from rest_framework.permissions import SAFE_METHODS
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsRestaurantAdmin, IsRestaurantStaff
from apps.core.permissions import CsrfProtectedAllowAny
from apps.core.serializers import validated

from . import admin_services
from .models import Closure, Table
from .serializers import (
    ClosureSerializer,
    ContactSerializer,
    HoursSerializer,
    TableSerializer,
    closure_payload,
    contact_payload,
    hours_payload,
    settings_payload,
    table_payload,
)
from .services import ScheduleRow, active_capacity, current_schedule, get_settings


@method_decorator(never_cache, name="dispatch")
class ConfigurationView(APIView):
    """Staff can read; only the restaurant admin can write (docs/permissions.md)."""

    def get_permissions(self):
        safe = self.request.method in SAFE_METHODS
        return [IsRestaurantStaff() if safe else IsRestaurantAdmin()]


@method_decorator(never_cache, name="dispatch")
class PublicRestaurantView(APIView):
    permission_classes = [CsrfProtectedAllowAny]

    def get(self, request):
        return Response(contact_payload(get_settings()))


class TableCollectionView(ConfigurationView):
    def get(self, request):
        return Response([table_payload(table) for table in Table.objects.all()])

    def post(self, request):
        table = admin_services.create_table(validated(TableSerializer, request.data))
        return Response(table_payload(table), status=201)


class TableDetailView(ConfigurationView):
    def patch(self, request, pk):
        changes = validated(TableSerializer, request.data, partial=True)
        return Response(table_payload(admin_services.update_table(pk, changes)))


class HoursView(ConfigurationView):
    def get(self, request):
        return Response(hours_payload(get_settings(), current_schedule()))

    def put(self, request):
        data = validated(HoursSerializer, request.data)
        admin_services.replace_hours(
            [ScheduleRow(**row) for row in data["days"]],
            data["reservation_duration_minutes"],
            data["booking_interval_minutes"],
        )
        return self.get(request)


class SettingsView(ConfigurationView):
    def get(self, request):
        return Response(settings_payload(get_settings(), active_capacity()))

    def patch(self, request):
        admin_services.update_contact(validated(ContactSerializer, request.data, partial=True))
        return self.get(request)


class ClosureCollectionView(ConfigurationView):
    def get(self, request):
        return Response([closure_payload(closure) for closure in Closure.objects.all()])

    def post(self, request):
        closure = admin_services.create_closure(validated(ClosureSerializer, request.data))
        return Response(closure_payload(closure), status=201)


class ClosureDetailView(ConfigurationView):
    def patch(self, request, pk):
        changes = validated(ClosureSerializer, request.data, partial=True)
        return Response(closure_payload(admin_services.update_closure(pk, changes)))

    def delete(self, request, pk):
        admin_services.delete_closure(pk)
        return Response(status=204)
