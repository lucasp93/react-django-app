from django.db.models import OuterRef, Subquery
from django.db.models.functions import Coalesce
from django_filters.rest_framework import DjangoFilterBackend
from drf_spectacular.utils import extend_schema, extend_schema_view
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from ..orders.models import Order
from ..orders.throttles import AddressRateThrottle
from ..schema import ADMIN_ERRORS, NO_CONTENT, NOT_FOUND, TOO_MANY, detail, invalid
from ..users.permissions import IsAdminRole
from .filters import DiscountCodeFilter
from .models import Announcement, DiscountCode
from .schema import CodeCheckSerializer, SendCodesResultSerializer
from .emails import send_codes
from .serializers import (
    AnnouncementSerializer,
    ApplyCodeSerializer,
    DiscountCodeSerializer,
    RecipientSerializer,
    SendCodesSerializer,
    recipients,
)


@extend_schema_view(
    list=extend_schema(
        summary="List discount codes (admin)",
        description="Returns the codes, newest first, with their status, uses left and who used each one last. Filter by code, status, username, percentage or order number.",
        responses={200: DiscountCodeSerializer(many=True), 400: invalid("Invalid filter."), **ADMIN_ERRORS},
    ),
    retrieve=extend_schema(
        summary="Get a discount code (admin)",
        description="Returns one code with its percentage, uses, expiration date and latest order.",
        responses={200: DiscountCodeSerializer, 404: NOT_FOUND, **ADMIN_ERRORS},
    ),
    create=extend_schema(
        summary="Create discount codes (admin)",
        description="Makes `quantity` codes (1 by default) with random names and the same percentage, uses and optional expiration date, and returns all of them.",
        filters=False,
        responses={201: DiscountCodeSerializer(many=True), 400: invalid(), **ADMIN_ERRORS},
    ),
    update=extend_schema(
        summary="Replace a discount code (admin)",
        description="Updates a code: `percentage` and `max_uses` are required. The code itself never changes, and `quantity` and `expires_on` can only be sent when creating. Past orders keep their discount.",
        responses={200: DiscountCodeSerializer, 400: invalid(), 404: NOT_FOUND, **ADMIN_ERRORS},
    ),
    partial_update=extend_schema(
        summary="Change a discount code (admin)",
        description="Updates only the fields that are sent, for example `uses_left` set to 0 to stop a code from being used. `quantity` and `expires_on` can only be sent when creating.",
        responses={200: DiscountCodeSerializer, 400: invalid(), 404: NOT_FOUND, **ADMIN_ERRORS},
    ),
    destroy=extend_schema(
        summary="Delete a discount code (admin)",
        description="Permanently deletes the code, so it can't be used again. Orders that used it keep their discount.",
        responses={204: NO_CONTENT, 404: NOT_FOUND, **ADMIN_ERRORS}
    ),
)
class DiscountCodeViewSet(viewsets.ModelViewSet):
    """
    Admins make, change and delete the codes. Anyone can check a code (`validate`),
    which is how the checkout learns its percentage before the order is placed.
    """

    serializer_class = DiscountCodeSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_class = DiscountCodeFilter
    throttle_scope = "discount_codes"

    def get_permissions(self):
        return [AllowAny()] if self.action == "validate" else [IsAdminRole()]

    def get_throttles(self):
        # Codes are random, but the check is public: keep it from being used to guess them.
        return [AddressRateThrottle()] if self.action == "validate" else []

    def get_queryset(self):
        latest = Order.objects.filter(discount=OuterRef("pk")).order_by("-id")
        return DiscountCode.objects.annotate(
            order_id=Subquery(latest.values("id")[:1]),
            username=Subquery(latest.values("user__username")[:1]),
            email=Subquery(latest.values(address=Coalesce("user__email", "email"))[:1]),
        )

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = dict(serializer.validated_data)
        quantity = data.pop("quantity", 1)
        data.setdefault("uses_left", data["max_uses"])
        created = [DiscountCode.create_random(**data) for _ in range(quantity)]
        rows = self.get_queryset().filter(pk__in=[code.pk for code in created]).order_by("id")
        return Response(self.get_serializer(rows, many=True).data, status=status.HTTP_201_CREATED)

    @extend_schema(
        summary="List who codes can be emailed to (admin)",
        description="Returns the enabled accounts with an email that are not admins. Use their ids in `POST /api/discount-codes/send/`.",
        filters=False,
        responses={200: RecipientSerializer(many=True), **ADMIN_ERRORS},
    )
    @action(detail=False, methods=["get"])
    def recipients(self, request):
        """The users that codes can be emailed to."""
        return Response(RecipientSerializer(recipients(), many=True).data)

    @extend_schema(
        summary="Email a code to each user (admin)",
        description="Makes a single-use code for each chosen user and emails it with your message. A code whose email fails is deleted, and that username is listed in `failed`.",
        request=SendCodesSerializer,
        responses={
            200: SendCodesResultSerializer,
            400: invalid(),
            502: detail("The email server could not be reached."),
            **ADMIN_ERRORS,
        },
    )
    @action(detail=False, methods=["post"])
    def send(self, request):
        """Makes a single-use code for each user and emails it to them."""
        serializer = SendCodesSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        result = send_codes(**serializer.validated_data)
        if result is None:
            return Response(
                {"detail": "The email server could not be reached. No codes were created."},
                status=status.HTTP_502_BAD_GATEWAY,
            )
        sent, failed = result
        return Response({"sent": sent, "failed": failed})

    @extend_schema(
        summary="Check a discount code",
        description="Tells the percentage of a code, so the checkout can show the discount. It uses nothing up: that happens when the order is placed. Limited to 30 checks per hour from each address.",
        request=ApplyCodeSerializer,
        responses={200: CodeCheckSerializer, 400: invalid(), 429: TOO_MANY},
    )
    @action(detail=False, methods=["post"])
    def validate(self, request):
        """The percentage of a code that can still be used. Nothing is used up here: that happens with the order."""
        serializer = ApplyCodeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        code = serializer.validated_data["code"]
        return Response({"code": code.code, "percentage": code.percentage})


@extend_schema_view(
    list=extend_schema(
        summary="List announcements",
        description="Returns the messages of the home page bar, in English and Spanish. Visitors get only the enabled ones; admins also get the disabled ones, unless they filter with `enabled=true`.",
    ),
    retrieve=extend_schema(
        summary="Get an announcement",
        description="Returns one announcement. A disabled one is only found by admins.",
        responses={200: AnnouncementSerializer, 404: NOT_FOUND},
    ),
    create=extend_schema(
        summary="Create an announcement (admin)",
        description="Adds a message to the home page bar, of type `discounts`, `info` or `partnership`, with its English `text` and optional Spanish `translation`.",
        responses={201: AnnouncementSerializer, 400: invalid(), **ADMIN_ERRORS},
    ),
    update=extend_schema(
        summary="Replace an announcement (admin)",
        description="Updates an announcement with all its data: `type` and `text` are required. To send only what changes, use PATCH.",
        responses={200: AnnouncementSerializer, 400: invalid(), 404: NOT_FOUND, **ADMIN_ERRORS},
    ),
    partial_update=extend_schema(
        summary="Change an announcement (admin)",
        description="Updates only the fields that are sent, for example `enabled` to show or hide it.",
        responses={200: AnnouncementSerializer, 400: invalid(), 404: NOT_FOUND, **ADMIN_ERRORS},
    ),
    destroy=extend_schema(
        summary="Delete an announcement (admin)",
        description="Permanently removes the announcement. To hide it and keep it, set `enabled` to false instead.",
        responses={204: NO_CONTENT, 404: NOT_FOUND, **ADMIN_ERRORS}
    ),
)
class AnnouncementViewSet(viewsets.ModelViewSet):
    """
    Anyone reads the enabled announcements; admins also see the disabled ones, and write them.
    The bar asks with `?enabled=true`, so that admins see what visitors see.
    """

    serializer_class = AnnouncementSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ["enabled"]

    def get_queryset(self):
        user = self.request.user
        if user.is_authenticated and user.is_admin:
            return Announcement.objects.all()
        return Announcement.objects.filter(enabled=True)

    def get_permissions(self):
        return [AllowAny()] if self.action in ("list", "retrieve") else [IsAdminRole()]
