"""Create or update a restaurant panel account (no default passwords).

Usage:
  python manage.py create_staff USERNAME --email EMAIL [--admin] [--first-name ..] [--last-name ..]

The password is read from the MESAFLOW_STAFF_PASSWORD environment variable or
asked interactively; it is validated with Django's password validators.
"""

import getpass
import os

from django.contrib.auth import get_user_model, password_validation
from django.contrib.auth.models import Group
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.accounts.roles import ADMIN_GROUP, ROLE_GROUPS, STAFF_GROUP

PASSWORD_ENV = "MESAFLOW_STAFF_PASSWORD"


class Command(BaseCommand):
    help = "Create or update a restaurant staff/admin account."

    def add_arguments(self, parser):
        parser.add_argument("username")
        parser.add_argument("--email", required=True)
        parser.add_argument("--first-name", default="")
        parser.add_argument("--last-name", default="")
        parser.add_argument("--admin", action="store_true", help="Grant restaurant_admin role.")

    def _read_password(self, user):
        password = os.environ.get(PASSWORD_ENV)
        if not password:
            if not os.isatty(0):
                raise CommandError(f"Set {PASSWORD_ENV} or run interactively.")
            password = getpass.getpass("Contraseña: ")
            if password != getpass.getpass("Repite la contraseña: "):
                raise CommandError("Las contraseñas no coinciden.")
        try:
            password_validation.validate_password(password, user)
        except ValidationError as exc:
            raise CommandError("; ".join(exc.messages)) from exc
        return password

    @transaction.atomic
    def handle(self, *args, **options):
        User = get_user_model()
        user, created = User.objects.get_or_create(username=options["username"])
        user.email = options["email"]
        user.first_name = options["first_name"]
        user.last_name = options["last_name"]
        user.is_active = True
        user.set_password(self._read_password(user))
        user.save()

        role_group = Group.objects.get(name=ADMIN_GROUP if options["admin"] else STAFF_GROUP)
        user.groups.remove(*Group.objects.filter(name__in=ROLE_GROUPS))
        user.groups.add(role_group)

        action = "creada" if created else "actualizada"
        self.stdout.write(
            self.style.SUCCESS(f"Cuenta {action}: {user.username} ({role_group.name})")
        )
