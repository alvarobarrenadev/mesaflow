from django.apps import AppConfig


class SpikeConfig(AppConfig):
    """Temporary app for spec 001. Removed (with its migrations) in spec 002."""

    name = "apps.spike"
    label = "spike"
