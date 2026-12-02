from django.contrib.auth import authenticate, login, logout
from django.middleware.csrf import get_token
from django.utils.decorators import method_decorator
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core import rate_limit
from apps.core.exceptions import ApiError
from apps.core.permissions import CsrfProtectedAllowAny
from apps.core.serializers import validated

from .permissions import IsRestaurantStaff, request_role
from .roles import user_role
from .serializers import LoginSerializer, ProfileSerializer, user_payload


@method_decorator([never_cache, ensure_csrf_cookie], name="dispatch")
class CsrfView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def get(self, request):
        return Response({"csrf_token": get_token(request)})


@method_decorator(never_cache, name="dispatch")
class LoginView(APIView):
    permission_classes = [CsrfProtectedAllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        ip = rate_limit.client_ip(request) or ""
        subject = f"{ip}|{serializer.validated_data['username'].lower()}"
        rate_limit.hit("login", subject)
        user = authenticate(
            request,
            username=serializer.validated_data["username"],
            password=serializer.validated_data["password"],
        )
        # Users without a restaurant group cannot use the panel: same generic error,
        # so the response does not reveal whether the account exists.
        role = user_role(user) if user is not None else None
        if role is None:
            raise ApiError(
                "not_authenticated",
                "Usuario o contraseña incorrectos.",
                status_code=401,
            )
        rate_limit.clear("login", subject)  # Only failed attempts accumulate.
        login(request, user)  # Rotates session key and CSRF token.
        return Response({"user": user_payload(user, role), "csrf_token": get_token(request)})


@method_decorator(never_cache, name="dispatch")
class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        logout(request)
        return Response(status=204)


@method_decorator(never_cache, name="dispatch")
class MeView(APIView):
    permission_classes = [IsRestaurantStaff]

    def get(self, request):
        return Response(user_payload(request.user, request_role(request)))

    def patch(self, request):
        changes = validated(ProfileSerializer, request.data, partial=True)
        for field, value in changes.items():
            setattr(request.user, field, value)
        if changes:
            request.user.save(update_fields=list(changes))
        return self.get(request)
