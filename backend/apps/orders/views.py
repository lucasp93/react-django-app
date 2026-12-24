from zoneinfo import ZoneInfo

from django.utils import timezone
from django_filters.rest_framework import DjangoFilterBackend
from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from ..schema import ADMIN_ERRORS, NOT_FOUND, NOT_LOGGED_IN, TOO_MANY, invalid
from ..users.permissions import IsAdminRole
from .emails import send_order_confirmation
from .filters import OrderFilter
from .models import Order
from .pricing import PHOTO_PRICES
from .schema import ORDER_STATUS_REQUEST, CreatedOrderSerializer, OrderStatsSerializer, PrintSizeSerializer
from .serializers import NewOrderSerializer, OrderSerializer, OrderStatusSerializer, StatsFilterSerializer
from .stats import order_stats
from .throttles import AddressRateThrottle


@extend_schema_view(
    list=extend_schema(
        summary="List all orders (admin)",
        description="Returns every customer's orders, newest first, with their photos and totals. Filter by order number, name or email.",
        responses={200: OrderSerializer(many=True), **ADMIN_ERRORS},
    ),
    retrieve=extend_schema(
        summary="Get an order (admin)",
        description="Returns one order with its customer details, photos, discount, total and status.",
        responses={200: OrderSerializer, 404: NOT_FOUND, **ADMIN_ERRORS}
    ),
)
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

    @extend_schema(
        summary="List print sizes and prices",
        description="Returns the sizes, in inches, that a photo can be printed in, with the price of each. Use them to build the cart. No account is needed.",
        filters=False, responses=PrintSizeSerializer
    )
    @action(detail=False, methods=["get"])
    def sizes(self, request):
        """
        Print sizes that can be ordered and their price
        """
        return Response([{"size": size, "price": str(price)} for size, price in PHOTO_PRICES.items()])

    @extend_schema(
        summary="List my orders",
        description="Returns the orders the logged-in user placed while logged in. Orders placed as a guest are not included, even with the same email.",
        filters=False,  # Unlike the list of all orders, it takes none.
        responses={200: OrderSerializer(many=True), 401: NOT_LOGGED_IN},
    )
    @action(detail=False, methods=["get"])
    def mine(self, request):
        """
        Orders the current user placed while logged in
        """
        orders = self.get_queryset().filter(user=request.user)
        return Response(self.get_serializer(orders, many=True).data)

    @extend_schema(
        summary="Order and sales statistics (admin)",
        description="Returns order counts by status, sales, customers, average sale, a timeline and the best-selling photos. Choose a `year`, or a `year` and `month`. Only completed orders count as sales.",
        parameters=[
            StatsFilterSerializer,
            OpenApiParameter("tz", description="Time zone, such as Europe/Madrid. UTC if missing or unknown."),
        ],
        responses={200: OrderStatsSerializer, 400: invalid("Invalid filter."), **ADMIN_ERRORS},
    )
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

    @extend_schema(
        summary="Change the status of an order (admin)",
        description="Marks an order as `pending`, `completed` or `cancelled`. Nothing else of an order can be changed.",
        request={"application/json": ORDER_STATUS_REQUEST},
        responses={200: OrderSerializer, 400: invalid(), 404: NOT_FOUND, **ADMIN_ERRORS},
    )
    def partial_update(self, request, pk=None):
        order = self.get_object()
        serializer = OrderStatusSerializer(order, data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(self.get_serializer(order).data)

    @extend_schema(
        summary="Place an order",
        description="Orders prints of photos, with or without an account. Prices are set by the server, a `discount_code` uses up one of its uses, and a confirmation email is sent. Limited to 20 orders per hour from each address.",
        request=NewOrderSerializer,
        responses={201: CreatedOrderSerializer, 400: invalid(), 429: TOO_MANY},
    )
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
