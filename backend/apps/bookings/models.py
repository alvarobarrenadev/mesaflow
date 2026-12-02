"""Bookings and idempotency records. All writes go through apps.bookings.services."""

import secrets

from django.conf import settings
from django.contrib.postgres.constraints import ExclusionConstraint
from django.contrib.postgres.fields import DateTimeRangeField, RangeBoundary, RangeOperators
from django.db import models
from django.db.models import F, Func, Q

from apps.restaurant.models import Table

MIN_GUESTS, MAX_GUESTS = 1, 6
NO_OVERLAP_CONSTRAINT = "booking_no_overlap"
# 32 unambiguous symbols (no I, O, 0, 1): 60 random bits per reference.
REFERENCE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def generate_reference() -> str:
    return "RES-" + "".join(secrets.choice(REFERENCE_ALPHABET) for _ in range(12))


class Status(models.TextChoices):
    PENDING = "PENDING", "Pendiente"
    CONFIRMED = "CONFIRMED", "Confirmada"
    IN_PROGRESS = "IN_PROGRESS", "En curso"
    COMPLETED = "COMPLETED", "Completada"
    CANCELLED = "CANCELLED", "Cancelada"
    NO_SHOW = "NO_SHOW", "No asistió"


BLOCKING_STATUSES = [Status.PENDING, Status.CONFIRMED, Status.IN_PROGRESS]


class Origin(models.TextChoices):
    ONLINE = "ONLINE", "Online"
    MANUAL = "MANUAL", "Manual"


class TsTzRange(Func):
    function = "TSTZRANGE"
    output_field = DateTimeRangeField()


class Booking(models.Model):
    reference = models.CharField(
        "referencia", max_length=16, unique=True, default=generate_reference, editable=False
    )
    table = models.ForeignKey(
        Table, on_delete=models.PROTECT, related_name="bookings", verbose_name="mesa"
    )
    customer_name = models.CharField("nombre", max_length=120)
    customer_email = models.EmailField("correo electrónico", max_length=254)
    customer_phone = models.CharField("teléfono", max_length=32)
    guests = models.PositiveSmallIntegerField("comensales")
    start_at = models.DateTimeField("inicio")
    end_at = models.DateTimeField("fin")
    status = models.CharField("estado", max_length=12, choices=Status)
    origin = models.CharField("origen", max_length=6, choices=Origin)
    notes = models.CharField("observaciones", max_length=500, blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="+",
    )
    arrived_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    version = models.PositiveIntegerField(default=1)

    class Meta:
        verbose_name = "reserva"
        ordering = ["start_at", "id"]
        indexes = [
            models.Index(fields=["start_at", "status"], name="booking_start_status"),
            models.Index(fields=["table", "start_at"], name="booking_table_start"),
        ]
        constraints = [
            ExclusionConstraint(
                name=NO_OVERLAP_CONSTRAINT,
                index_type="GIST",
                expressions=[
                    ("table", RangeOperators.EQUAL),
                    (
                        TsTzRange("start_at", "end_at", RangeBoundary()),
                        RangeOperators.OVERLAPS,
                    ),
                ],
                condition=Q(status__in=BLOCKING_STATUSES),
            ),
            models.CheckConstraint(
                condition=Q(start_at__lt=F("end_at")), name="booking_start_before_end"
            ),
            models.CheckConstraint(
                condition=Q(guests__gte=MIN_GUESTS, guests__lte=MAX_GUESTS),
                name="booking_guests_valid",
            ),
            models.CheckConstraint(
                condition=Q(status__in=Status.values), name="booking_status_valid"
            ),
            models.CheckConstraint(
                condition=Q(origin__in=Origin.values), name="booking_origin_valid"
            ),
            models.CheckConstraint(condition=Q(version__gte=1), name="booking_version_positive"),
        ]

    def __str__(self) -> str:
        return self.reference


class IdempotencyRecord(models.Model):
    """Stored in the same transaction as the booking. Never contains personal data."""

    scope = models.CharField(max_length=60)
    key = models.UUIDField()
    payload_hash = models.CharField(max_length=64)
    booking = models.ForeignKey(Booking, on_delete=models.PROTECT, related_name="+")
    response_snapshot = models.JSONField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["scope", "key"], name="idempotency_scope_key_unique")
        ]

    def __str__(self) -> str:
        return f"{self.scope} · {self.key}"
