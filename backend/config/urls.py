from django.contrib import admin
from django.urls import include, path

from apps.core.views import health

# Django admin is optional and restricted to superusers (docs/security.md).
admin.site.has_permission = lambda request: request.user.is_active and request.user.is_superuser

urlpatterns = [
    path("api/health/", health, name="health"),
    path("api/auth/", include("apps.accounts.urls")),
    path("api/", include("apps.bookings.urls")),
    path("api/", include("apps.restaurant.urls")),
    path("admin/", admin.site.urls),
]

handler404 = "apps.core.views.not_found"
handler500 = "apps.core.views.server_error"
