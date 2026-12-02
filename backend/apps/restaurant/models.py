"""Restaurant configuration: settings singleton, tables, opening hours and closures."""

from django.db import models
from django.db.models import Q

SETTINGS_PK = 1
RESTAURANT_NAME = "Casa Oliva"  # Fixed brand: single restaurant.
RESTAURANT_CUISINE = "Mediterránea contemporánea"
TABLE_CODE_PATTERN = r"^[A-Z0-9-]{1,12}$"


class ReservationDuration(models.IntegerChoices):
    MIN_60 = 60, "60 minutos"
    MIN_90 = 90, "90 minutos"
    MIN_120 = 120, "120 minutos"


class BookingInterval(models.IntegerChoices):
    MIN_15 = 15, "15 minutos"
    MIN_30 = 30, "30 minutos"
    MIN_60 = 60, "60 minutos"


class RestaurantSettings(models.Model):
    """Singleton (pk=1). Also the transactional mutex for availability writes (BR05)."""

    id = models.PositiveSmallIntegerField(primary_key=True, default=SETTINGS_PK, editable=False)
    address = models.CharField("dirección", max_length=200)
    phone = models.CharField("teléfono", max_length=32)
    email = models.EmailField("correo electrónico", max_length=254)
    reservation_duration_minutes = models.PositiveSmallIntegerField(
        "duración de la reserva",
        choices=ReservationDuration,
        default=ReservationDuration.MIN_90,
    )
    booking_interval_minutes = models.PositiveSmallIntegerField(
        "intervalo entre horas",
        choices=BookingInterval,
        default=BookingInterval.MIN_30,
    )
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "configuración del restaurante"
        constraints = [
            models.CheckConstraint(
                condition=Q(id=SETTINGS_PK), name="restaurant_settings_singleton"
            ),
            models.CheckConstraint(
                condition=Q(reservation_duration_minutes__in=ReservationDuration.values),
                name="restaurant_settings_duration_valid",
            ),
            models.CheckConstraint(
                condition=Q(booking_interval_minutes__in=BookingInterval.values),
                name="restaurant_settings_interval_valid",
            ),
        ]

    def __str__(self) -> str:
        return "Configuración de Casa Oliva"

    def delete(self, *args, **kwargs):
        raise RuntimeError("RestaurantSettings is a singleton and cannot be deleted.")


class Zone(models.TextChoices):
    INTERIOR = "INTERIOR", "Interior"
    TERRACE = "TERRACE", "Terraza"


class Capacity(models.IntegerChoices):
    TWO = 2, "2 personas"
    FOUR = 4, "4 personas"
    SIX = 6, "6 personas"


def normalize_table_code(value: str) -> str:
    return value.strip().upper()


class Table(models.Model):
    code = models.CharField("código", max_length=12, unique=True)
    capacity = models.PositiveSmallIntegerField("capacidad", choices=Capacity)
    zone = models.CharField("zona", max_length=10, choices=Zone)
    is_active = models.BooleanField("activa", default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "mesa"
        ordering = ["code"]
        indexes = [
            models.Index(
                fields=["is_active", "capacity", "code"], name="table_active_capacity_code"
            ),
        ]
        constraints = [
            models.CheckConstraint(
                condition=Q(code__regex=TABLE_CODE_PATTERN), name="table_code_normalized"
            ),
            models.CheckConstraint(
                condition=Q(capacity__in=Capacity.values), name="table_capacity_valid"
            ),
            models.CheckConstraint(condition=Q(zone__in=Zone.values), name="table_zone_valid"),
        ]

    def __str__(self) -> str:
        return self.code

    def save(self, *args, **kwargs):
        self.code = normalize_table_code(self.code)
        super().save(*args, **kwargs)


class Weekday(models.IntegerChoices):
    MONDAY = 0, "Lunes"
    TUESDAY = 1, "Martes"
    WEDNESDAY = 2, "Miércoles"
    THURSDAY = 3, "Jueves"
    FRIDAY = 4, "Viernes"
    SATURDAY = 5, "Sábado"
    SUNDAY = 6, "Domingo"


class Service(models.TextChoices):
    LUNCH = "LUNCH", "Comida"
    DINNER = "DINNER", "Cena"


class Availability(models.Model):
    """Opening hours of one service on one weekday. Cross-row rules live in services."""

    weekday = models.PositiveSmallIntegerField("día", choices=Weekday)
    service = models.CharField("turno", max_length=6, choices=Service)
    is_enabled = models.BooleanField("abierto", default=True)
    opening_time = models.TimeField("apertura")
    closing_time = models.TimeField("cierre")

    class Meta:
        verbose_name = "horario"
        verbose_name_plural = "horarios"
        ordering = ["weekday", "opening_time"]
        constraints = [
            models.UniqueConstraint(
                fields=["weekday", "service"], name="availability_weekday_service_unique"
            ),
            models.CheckConstraint(
                condition=Q(weekday__gte=0, weekday__lte=6), name="availability_weekday_valid"
            ),
            models.CheckConstraint(
                condition=Q(service__in=Service.values), name="availability_service_valid"
            ),
            # Same-day services only: closing after opening, never past midnight.
            models.CheckConstraint(
                condition=Q(opening_time__lt=models.F("closing_time")),
                name="availability_opening_before_closing",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.get_weekday_display()} · {self.get_service_display()}"


class Closure(models.Model):
    """Exceptional full-day closure."""

    date = models.DateField("fecha", unique=True)
    reason = models.CharField("motivo", max_length=120)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "cierre excepcional"
        verbose_name_plural = "cierres excepcionales"
        ordering = ["date"]

    def __str__(self) -> str:
        return f"{self.date:%Y-%m-%d} · {self.reason}"
