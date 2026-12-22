from django.db.models import OuterRef, Subquery
from django.db.models.functions import Coalesce
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from ..orders.models import Order
from ..orders.throttles import AddressRateThrottle
from ..users.permissions import IsAdminRole
from .filters import DiscountCodeFilter
from .models import Announcement, DiscountCode
from .emails import send_codes
from .serializers import (
    AnnouncementSerializer,
    ApplyCodeSerializer,
    DiscountCodeSerializer,
    RecipientSerializer,
    SendCodesSerializer,
    recipients,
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

    @action(detail=False, methods=["get"])
    def recipients(self, request):
        """The users that codes can be emailed to."""
        return Response(RecipientSerializer(recipients(), many=True).data)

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

    @action(detail=False, methods=["post"])
    def validate(self, request):
        """The percentage of a code that can still be used. Nothing is used up here: that happens with the order."""
        serializer = ApplyCodeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        code = serializer.validated_data["code"]
        return Response({"code": code.code, "percentage": code.percentage})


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
