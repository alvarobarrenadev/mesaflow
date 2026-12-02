"""Idempotent demo seed: creates missing tables only, never overwrites existing data.

Settings and opening hours come from migrations. No user accounts or passwords are
created here: use ``create_staff``. Run explicitly; never as part of a build.
"""

from django.core.management.base import BaseCommand
from django.db import transaction

from apps.restaurant.models import Table, Zone
from apps.restaurant.services import active_capacity, lock_restaurant

DEMO_TABLES = (
    ("M01", 2, Zone.INTERIOR),
    ("M02", 2, Zone.INTERIOR),
    ("M03", 4, Zone.INTERIOR),
    ("M04", 4, Zone.INTERIOR),
    ("M05", 4, Zone.INTERIOR),
    ("M06", 6, Zone.INTERIOR),
    ("M07", 6, Zone.INTERIOR),
    ("M08", 4, Zone.INTERIOR),
    ("M09", 2, Zone.TERRACE),
    ("M10", 2, Zone.TERRACE),
    ("M11", 4, Zone.TERRACE),
    ("M12", 4, Zone.TERRACE),
)


class Command(BaseCommand):
    help = "Create the Casa Oliva demo tables (idempotent)."

    @transaction.atomic
    def handle(self, *args, **options):
        lock_restaurant()
        created = 0
        for code, capacity, zone in DEMO_TABLES:
            _, was_created = Table.objects.get_or_create(
                code=code, defaults={"capacity": capacity, "zone": zone}
            )
            created += was_created
        self.stdout.write(
            self.style.SUCCESS(
                f"Mesas creadas: {created}; existentes: {len(DEMO_TABLES) - created}; "
                f"aforo activo: {active_capacity()} plazas."
            )
        )
