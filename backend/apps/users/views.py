import math

from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.utils import timezone
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import status, viewsets
from rest_framework.authtoken.models import Token
from rest_framework.decorators import action
from rest_framework.exceptions import Throttled, ValidationError
from rest_framework.filters import OrderingFilter, SearchFilter
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from ..users.lockout import clear
from ..users.models import User
from ..users.password_reset import minutes_valid, send_reset_link, user_for_link
from ..users.permissions import IsAdminRole
from ..users.serializers import (
    LoginSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetSerializer,
    RegisterSerializer,
    UserSerializer,
)
from ..users.throttles import ResetEmailThrottle


class UserViewSet(viewsets.ModelViewSet):
    """
    Standard CRUD actions for Users, restricted to admins.
    Public sign-up goes through RegisterView.
    """

    permission_classes = [IsAdminRole]

    queryset = User.objects.all().order_by("id")
    serializer_class = UserSerializer

    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_fields = ["username", "email", "role", "last_login"]
    search_fields = ["username", "email"]  # Enable partial searching via ?search=
    ordering_fields = ["date_joined", "username"]

    @action(detail=False, methods=["get"], permission_classes=[IsAuthenticated])
    def me(self, request):
        """
        Returns the current user
        """
        serializer = UserSerializer(request.user)
        return Response(serializer.data)


class RegisterView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class LoginView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]

        # Every login starts a new session, and a user has only one.
        with transaction.atomic():
            # Simultaneous logins take turns, as two tokens for one user are an error.
            current = User.objects.select_for_update(no_key=True).filter(pk=user.pk).first()
            if not current or current.password != user.password:
                # Changed since it was checked: the old password must not open a session.
                raise ValidationError({"detail": "Your password has changed. Log in with the new one."})
            Token.objects.filter(user=user).delete()
            token = Token.objects.create(user=user)
            user.last_login = timezone.now()
            user.save(update_fields=["last_login"])

        return Response({"token": token.key, "user": UserSerializer(user).data})


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        request.auth.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class PasswordResetView(APIView):
    """Emails a link to change the password, both for forgotten and known ones."""

    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "password_reset"

    def throttled(self, request, wait):
        minutes = max(1, math.ceil((wait or 0) / 60))
        error = Throttled(detail=f"Too many requests. Try again in {minutes} minute{'' if minutes == 1 else 's'}.")
        error.wait = wait  # For Retry-After. As an argument, it would be added to the message.
        raise error

    def post(self, request):
        serializer = PasswordResetSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        accounts = User.objects.filter(email__iexact=serializer.validated_data["email"])
        if not accounts:
            raise ValidationError({"detail": "No account exists with this email."})
        active = [user for user in accounts if user.is_active]
        if not active:
            raise ValidationError({"detail": "This account is disabled. Please contact us."})

        for user in active:
            limit = ResetEmailThrottle(user)
            if not limit.allow_request(request, self):
                self.throttled(request, limit.wait())
            if not send_reset_link(user):
                return Response(
                    {"detail": "The email could not be sent. Please try again later."},
                    status=status.HTTP_502_BAD_GATEWAY,
                )
        sent = "We sent you an email with a link to change your password."
        return Response({"detail": f"{sent} It works for {minutes_valid()} minutes."})


class PasswordResetConfirmView(APIView):
    """Saves the new password, given the secret of the emailed link."""

    authentication_classes = []
    permission_classes = [AllowAny]

    @transaction.atomic
    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        user = user_for_link(data["uid"], data["token"])
        if not user:
            raise ValidationError({"detail": "This link is not valid or has expired. Ask for a new one."})
        try:
            validate_password(data["password"], user)
        except DjangoValidationError as error:
            raise ValidationError({"password": error.messages})

        user.set_password(data["password"])
        user.save(update_fields=["password", "updated_at"])
        # Whoever knew the old password is out, and the owner can log in right away.
        Token.objects.filter(user=user).delete()
        clear(user)
        return Response(status=status.HTTP_204_NO_CONTENT)
