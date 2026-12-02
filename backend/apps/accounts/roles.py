"""Restaurant roles as native Django groups (docs/data-model.md, docs/permissions.md)."""

STAFF_GROUP = "staff_restaurant"
ADMIN_GROUP = "restaurant_admin"
ROLE_GROUPS = (STAFF_GROUP, ADMIN_GROUP)

ROLE_STAFF = "staff"
ROLE_ADMIN = "admin"


def user_role(user) -> str | None:
    """Return 'admin', 'staff' or None (no panel access)."""
    if not user or not user.is_authenticated or not user.is_active:
        return None
    names = set(user.groups.filter(name__in=ROLE_GROUPS).values_list("name", flat=True))
    if ADMIN_GROUP in names:
        return ROLE_ADMIN
    if STAFF_GROUP in names:
        return ROLE_STAFF
    return None
