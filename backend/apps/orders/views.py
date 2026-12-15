from zoneinfo import ZoneInfo

from django.utils import timezone
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from ..users.permissions import IsAdminRole
from .emails import send_order_confirmation
from .filters import OrderFilter
from .models import Order
from .pricing import PHOTO_PRICES
from .serializers import NewOrderSerializer, OrderSerializer, OrderStatusSerializer, StatsFilterSerializer
from .stats import order_stats
from .throttles import AddressRateThrottle


class OrderViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    """
    Anyone can place an order, with or without an account. Admins can see
    all of them and change their status, and users can only see their own.
    """

    queryset = Order.objects.prefetch_related("items")
    serializer_class = OrderSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_class = OrderFilter
    throttle_scope = "orders"

    def get_permissions(self):
        if self.action in ("create", "sizes"):
            return [AllowAny()]
        return [IsAuthenticated()] if self.action == "mine" else [IsAdminRole()]

    def get_throttles(self):
        return [AddressRateThrottle()] if self.action == "create" else []

    @action(detail=False, methods=["get"])
    def sizes(self, request):
        """
        Print sizes that can be ordered and their price
        """
        return Response([{"size": size, "price": str(price)} for size, price in PHOTO_PRICES.items()])

    @action(detail=False, methods=["get"])
    def mine(self, request):
        """
        Orders the current user placed while logged in
        """
        orders = self.get_queryset().filter(user=request.user)
        return Response(self.get_serializer(orders, many=True).data)

    @action(detail=False, methods=["get"])
    def stats(self, request):
        """
        Order and sales figures, optionally of one ?year= and ?month=, in the ?tz= time zone
        """
        filters = StatsFilterSerializer(data=request.query_params)
        filters.is_valid(raise_exception=True)
        try:
            tz = ZoneInfo(request.query_params["tz"])
        except (KeyError, ValueError, OSError):  # Missing or unknown.
            tz = timezone.get_default_timezone()
        return Response(order_stats(tz, **filters.validated_data))

    def partial_update(self, request, pk=None):
        order = self.get_object()
        serializer = OrderStatusSerializer(order, data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(self.get_serializer(order).data)

    def create(self, request):
        serializer = NewOrderSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = request.user if request.user.is_authenticated else None
        order = serializer.save(user=user)
        if user:
            self.complete_profile(user, order)
        email_sent = send_order_confirmation(order)
        return Response(
            {**OrderSerializer(order).data, "email_sent": email_sent}, status=status.HTTP_201_CREATED
        )

    @staticmethod
    def complete_profile(user, order):
        """Keeps the details the account did not have yet, to prefill the next order."""
        missing = [field for field in ("first_name", "last_name", "phone") if not getattr(user, field)]
        if missing:
            for field in missing:
                setattr(user, field, getattr(order, field))
            user.save(update_fields=missing)
