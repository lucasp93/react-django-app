import math

from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.utils import timezone
from django_filters.rest_framework import DjangoFilterBackend
from drf_spectacular.utils import extend_schema, extend_schema_view
from rest_framework import status, viewsets
from rest_framework.authtoken.models import Token
from rest_framework.decorators import action
from rest_framework.exceptions import Throttled, ValidationError
from rest_framework.filters import OrderingFilter, SearchFilter
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from ..schema import ADMIN_ERRORS, NO_CONTENT, NOT_FOUND, NOT_LOGGED_IN, TOO_MANY, detail, invalid
from ..users.lockout import clear
from ..users.models import User
from ..users.password_reset import minutes_valid, send_reset_link, user_for_link
from ..users.permissions import IsAdminRole
from ..users.schema import LoginResponseSerializer
from ..users.serializers import (
    LoginSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetSerializer,
    RegisterSerializer,
    UserSerializer,
)
from ..users.throttles import ResetEmailThrottle


@extend_schema_view(
    list=extend_schema(
        summary="List users (admin)",
        description="Returns all accounts with their role and last login. Filter by exact values, search for part of a username or email with `search`, and sort with `ordering`.",
        responses={200: UserSerializer(many=True), **ADMIN_ERRORS},
    ),
    retrieve=extend_schema(
        summary="Get a user (admin)",
        description="Returns the details of one account: contact data, role and dates. The password is never returned.",
        responses={200: UserSerializer, 404: NOT_FOUND, **ADMIN_ERRORS}
    ),
    create=extend_schema(
        summary="Create a user (admin)",
        description="Creates an account with any role of the settings, such as `admin` or `user`; this is the way to add another admin. A password is required. Visitors sign up with `POST /api/auth/register/` instead.",
        responses={201: UserSerializer, 400: invalid(), **ADMIN_ERRORS}
    ),
    update=extend_schema(
        summary="Replace a user (admin)",
        description="Updates an account with all its data: `username`, `email` and `role` are required, and `password` only to change it. A new password closes the user's session and lifts a login lockout.",
        responses={200: UserSerializer, 400: invalid(), 404: NOT_FOUND, **ADMIN_ERRORS},
    ),
    partial_update=extend_schema(
        summary="Change a user (admin)",
        description="Updates only the fields that are sent, for example the `role`. Sending `password` closes the user's session and lifts a login lockout.",
        responses={200: UserSerializer, 400: invalid(), 404: NOT_FOUND, **ADMIN_ERRORS},
    ),
    destroy=extend_schema(
        summary="Delete a user (admin)",
        description="Permanently deletes the account, its session and its favorites. The orders it placed are kept.",
        responses={204: NO_CONTENT, 404: NOT_FOUND, **ADMIN_ERRORS}
    ),
)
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

    @extend_schema(
        summary="Get my account",
        description="Returns the profile and role of whoever owns the token. Useful to know who is logged in and whether they are an admin.",
        responses={200: UserSerializer, 401: NOT_LOGGED_IN},
    )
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

    @extend_schema(
        summary="Sign up",
        description="Creates an account with the `user` role. It does not log in: call `POST /api/auth/login/` next. The email must not belong to another account.",
        request=RegisterSerializer, responses={201: RegisterSerializer, 400: invalid()}
    )
    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class LoginView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    @extend_schema(
        summary="Log in",
        description="Takes the username or email as `identifier`, and returns the token for the other requests with the user's profile. It replaces the previous session of that user. After 5 wrong passwords in a row, the account is locked for 15 minutes.",
        request=LoginSerializer,
        responses={
            200: LoginResponseSerializer,
            400: invalid("Unknown account or wrong password."),
            429: detail("Account locked after too many failed attempts."),
        },
    )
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

    @extend_schema(
        summary="Log out",
        description="Closes the current session: the token stops working.",
        request=None, responses={204: NO_CONTENT, 401: NOT_LOGGED_IN},
    )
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

    @extend_schema(
        summary="Email a link to change the password",
        description="First step to change a forgotten or known password. Sends a link that works once, for 60 minutes, to the account's email. Requests are limited per address and per account.",
        request=PasswordResetSerializer,
        responses={
            200: detail("The email was sent."),
            400: invalid("Unknown or disabled account."),
            429: TOO_MANY,
            502: detail("The email could not be sent."),
        },
    )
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

    @extend_schema(
        summary="Save the new password",
        description="Second step of a password change. Send the `uid` and `token` of the emailed link with the new password. It closes the user's session and lifts a login lockout.",
        request=PasswordResetConfirmSerializer,
        responses={204: NO_CONTENT, 400: invalid("Invalid or expired link, or weak password.")},
    )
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
