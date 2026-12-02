import uuid

from django.shortcuts import get_object_or_404
from django.utils.decorators import method_decorator
from django.views.decorators.cache import never_cache
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core import rate_limit
from apps.core.exceptions import ApiError
from apps.core.permissions import CsrfProtectedAllowAny
from apps.core.serializers import validated

from . import selectors, services
from .models import Booking
from .serializers import (
    AvailabilityQuery,
    BookingListQuery,
    BookingUpdateSerializer,
    CalendarQuery,
    FloorPlanQuery,
    InstantQuery,
    PublicBookingSerializer,
    SeriesPreviewSerializer,
    SeriesSerializer,
    StaffBookingSerializer,
    VersionSerializer,
    availability_payload,
    booking_detail,
    booking_event,
    dashboard_payload,
    floor_plan_payload,
    series_preview,
)


def idempotency_key(request) -> uuid.UUID:
    try:
        return uuid.UUID(request.headers.get("Idempotency-Key", ""))
    except ValueError as exc:
        raise ApiError(
            "validation_error", "La cabecera Idempotency-Key debe ser un UUID válido."
        ) from exc


@method_decorator(never_cache, name="dispatch")
class PublicAvailabilityView(APIView):
    permission_classes = [CsrfProtectedAllowAny]

    def get(self, request):
        query = validated(AvailabilityQuery, request.query_params)
        result = services.get_availability(
            query["date"], query["guests"], horizon_days=services.PUBLIC_HORIZON_DAYS
        )
        return Response(availability_payload(result, staff=False))


@method_decorator(never_cache, name="dispatch")
class PublicBookingView(APIView):
    permission_classes = [CsrfProtectedAllowAny]

    def post(self, request):
        ip = rate_limit.client_ip(request)
        if ip:
            rate_limit.hit("public_booking", ip)
        rate_limit.hit("public_booking_global")
        key = idempotency_key(request)
        data = validated(PublicBookingSerializer, request.data)
        booking, replay = services.create_booking(data, idempotency_key=key)
        if replay:
            return Response(replay)
        return Response(services.creation_snapshot(booking), status=201)


@method_decorator(never_cache, name="dispatch")
class StaffAvailabilityView(APIView):
    def get(self, request):
        query = validated(AvailabilityQuery, request.query_params)
        result = services.get_availability(
            query["date"],
            query["guests"],
            horizon_days=services.STAFF_HORIZON_DAYS,
            exclude_id=query.get("exclude_booking_id"),
        )
        return Response(availability_payload(result, staff=True))


class BookingPagination(PageNumberPagination):
    page_size = 20
    max_page_size = 100
    page_size_query_param = "page_size"


@method_decorator(never_cache, name="dispatch")
class BookingCollectionView(APIView):
    def get(self, request):
        bookings = selectors.list_bookings(validated(BookingListQuery, request.query_params))
        paginator = BookingPagination()
        page = paginator.paginate_queryset(bookings, request, view=self)
        return paginator.get_paginated_response([booking_detail(booking) for booking in page])

    def post(self, request):
        key = idempotency_key(request)
        data = validated(StaffBookingSerializer, request.data)
        booking, replay = services.create_booking(data, idempotency_key=key, user=request.user)
        if replay:
            return Response(replay)
        return Response(booking_detail(booking), status=201)


@method_decorator(never_cache, name="dispatch")
class BookingCalendarView(APIView):
    def get(self, request):
        bookings, closed = selectors.calendar(validated(CalendarQuery, request.query_params))
        events = [booking_event(booking) for booking in bookings]
        return Response({"events": events, "closed_periods": closed})


@method_decorator(never_cache, name="dispatch")
class FloorPlanView(APIView):
    def get(self, request):
        plan = selectors.floor_plan(validated(FloorPlanQuery, request.query_params))
        return Response(floor_plan_payload(plan))


@method_decorator(never_cache, name="dispatch")
class DashboardView(APIView):
    def get(self, request):
        data = selectors.dashboard(validated(InstantQuery, request.query_params))
        return Response(dashboard_payload(data))


@method_decorator(never_cache, name="dispatch")
class SeriesPreviewView(APIView):
    def post(self, request):
        data = validated(SeriesPreviewSerializer, request.data)
        return Response(series_preview(services.preview_series(data), data["time"]))


@method_decorator(never_cache, name="dispatch")
class SeriesView(APIView):
    def post(self, request):
        key = idempotency_key(request)
        data = validated(SeriesSerializer, request.data)
        series, bookings, replay = services.create_series(
            data, idempotency_key=key, user=request.user
        )
        if replay:
            return Response(replay)
        return Response(
            {
                "series_reference": series.reference,
                "bookings": [booking_detail(booking) for booking in bookings],
            },
            status=201,
        )


@method_decorator(never_cache, name="dispatch")
class BookingDetailView(APIView):
    def get(self, request, pk):
        booking = get_object_or_404(Booking.objects.select_related("table", "series"), pk=pk)
        return Response(booking_detail(booking))

    def patch(self, request, pk):
        changes = validated(BookingUpdateSerializer, request.data, partial=True)
        version = changes.pop("version")
        return Response(booking_detail(services.update_booking(pk, version, changes)))


@method_decorator(never_cache, name="dispatch")
class BookingTransitionView(APIView):
    action = None  # Set in urls.py: key of services.TRANSITIONS.

    def post(self, request, pk):
        version = validated(VersionSerializer, request.data)["version"]
        return Response(booking_detail(services.transition_booking(pk, version, self.action)))
