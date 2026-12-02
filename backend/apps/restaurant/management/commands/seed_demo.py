"""Idempotent demo seed: creates missing data only, never overwrites what exists.

``--bookings`` adds fictitious bookings for the coming days through the booking engine.

Settings and opening hours come from migrations. No user accounts or passwords are
created here: use ``create_staff``. Run explicitly; never as part of a build.
"""

import datetime
import uuid

from django.core.management.base import BaseCommand
from django.db import transaction

from apps.bookings.services import create_booking, local
from apps.core import clock
from apps.core.exceptions import ApiError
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
DEMO_DAYS = 14
# (time, guests, customer). Closed days and past or full slots are skipped by the engine.
DEMO_BOOKINGS = (
    ("13:00", 2, "Lucía Demo"),
    ("13:30", 4, "Mateo Demo"),
    ("14:00", 3, "Carmen Demo"),
    ("14:30", 6, "Hugo Demo"),
    ("20:00", 2, "Nora Demo"),
    ("20:30", 5, "Iván Demo"),
    ("21:00", 4, "Alba Demo"),
    ("21:30", 2, "Bruno Demo"),
)


class Command(BaseCommand):
    help = "Create the Casa Oliva demo tables and, optionally, bookings (idempotent)."

    def add_arguments(self, parser):
        parser.add_argument(
            "--bookings", action="store_true", help="Add fictitious bookings for the next days."
        )

    def handle(self, *args, **options):
        self.seed_tables()
        if options["bookings"]:
            self.seed_bookings()

    def seed_bookings(self):
        today = local(clock.now()).date()
        created = 0
        for offset in range(DEMO_DAYS):
            date = today + datetime.timedelta(days=offset)
            for index, (time, guests, name) in enumerate(DEMO_BOOKINGS):
                if (offset + index) % 3 == 0:  # Vary the load between days.
                    continue
                data = {
                    "date": date,
                    "time": datetime.time.fromisoformat(time),
                    "guests": guests,
                    "customer_name": name,
                    "customer_email": f"demo{index}@example.invalid",
                    "customer_phone": f"60000000{index}",
                    "notes": "",
                }
                # A key per date and entry makes reruns replay instead of duplicating.
                key = uuid.uuid5(uuid.NAMESPACE_URL, f"mesaflow-demo:{date}:{index}")
                try:
                    _, replay = create_booking(data, idempotency_key=key)
                except ApiError:
                    continue
                created += replay is None
        self.stdout.write(self.style.SUCCESS(f"Reservas de demostración creadas: {created}."))

    @transaction.atomic
    def seed_tables(self):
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
