from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle

from ..users.permissions import IsAdminRole
from .emails import send_order_confirmation
from .filters import OrderFilter
from .models import Order
from .pricing import PHOTO_PRICES
from .serializers import NewOrderSerializer, OrderSerializer


class OrderViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    """
    Anyone can place an order, with or without an account. Only admins can see them.
    """

    queryset = Order.objects.prefetch_related("items")
    serializer_class = OrderSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_class = OrderFilter
    throttle_scope = "orders"

    def get_permissions(self):
        return [AllowAny()] if self.action in ("create", "sizes") else [IsAdminRole()]

    def get_throttles(self):
        return [ScopedRateThrottle()] if self.action == "create" else []

    @action(detail=False, methods=["get"])
    def sizes(self, request):
        """
        Print sizes that can be ordered and their price
        """
        return Response([{"size": size, "price": str(price)} for size, price in PHOTO_PRICES.items()])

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
