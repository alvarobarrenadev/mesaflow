"""Create the settings singleton and the agreed opening hours (D05).

Monday closed; Tuesday to Sunday lunch 13:00-16:30 and dinner 20:00-23:30.
Contact values are fictitious demo data, editable by the admin (009).
"""

import datetime

from django.db import migrations

LUNCH = ("LUNCH", datetime.time(13, 0), datetime.time(16, 30))
DINNER = ("DINNER", datetime.time(20, 0), datetime.time(23, 30))


def seed(apps, schema_editor):
    RestaurantSettings = apps.get_model("restaurant", "RestaurantSettings")
    Availability = apps.get_model("restaurant", "Availability")
    RestaurantSettings.objects.get_or_create(
        pk=1,
        defaults={
            "address": "Calle Mayor 14, Madrid",
            "phone": "910 000 000",
            "email": "reservas@casaoliva.example",
            "reservation_duration_minutes": 90,
            "booking_interval_minutes": 30,
        },
    )
    for weekday in range(7):
        for service, opening, closing in (LUNCH, DINNER):
            Availability.objects.get_or_create(
                weekday=weekday,
                service=service,
                defaults={
                    "is_enabled": weekday != 0,
                    "opening_time": opening,
                    "closing_time": closing,
                },
            )


def unseed(apps, schema_editor):
    apps.get_model("restaurant", "Availability").objects.all().delete()
    apps.get_model("restaurant", "RestaurantSettings").objects.all().delete()


class Migration(migrations.Migration):
    dependencies = [("restaurant", "0001_initial")]

    operations = [migrations.RunPython(seed, unseed)]
