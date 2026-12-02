from django.urls import path

from . import views

urlpatterns = [
    path("public/availability/", views.PublicAvailabilityView.as_view()),
    path("public/bookings/", views.PublicBookingView.as_view()),
    path("availability/", views.StaffAvailabilityView.as_view()),
    path("dashboard/", views.DashboardView.as_view()),
    path("tables/status/", views.FloorPlanView.as_view()),
    path("bookings/", views.BookingCollectionView.as_view()),
    path("bookings/calendar/", views.BookingCalendarView.as_view()),
    path("bookings/recurring/preview/", views.SeriesPreviewView.as_view()),
    path("bookings/recurring/", views.SeriesView.as_view()),
    path("bookings/<int:pk>/", views.BookingDetailView.as_view()),
] + [
    path(
        f"bookings/<int:pk>/{action.replace('_', '-')}/",
        views.BookingTransitionView.as_view(action=action),
    )
    for action in ("confirm", "arrive", "complete", "cancel", "no_show")
]
