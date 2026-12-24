from decimal import ROUND_HALF_UP, Decimal

from django.db import transaction
from rest_framework import serializers

from ..app_settings.models import AppSettings
from ..discounts.models import DiscountCode
from ..discounts.serializers import INVALID_CODE
from ..photos.models import Photo
from .models import Order, OrderItem
from .pricing import PHOTO_PRICES


class OrderItemSerializer(serializers.ModelSerializer):
    subtotal = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)

    class Meta:
        model = OrderItem
        fields = ["id", "photo", "photo_name", "photo_url", "size", "orientation", "unit_price", "quantity", "subtotal"]


class OrderSerializer(serializers.ModelSerializer):
    number = serializers.CharField(read_only=True)
    items = OrderItemSerializer(many=True, read_only=True)
    subtotal = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)
    discount_code = serializers.CharField(read_only=True, default="")

    class Meta:
        model = Order
        fields = [
            "id", "number", "first_name", "last_name", "email", "phone", "status", "subtotal",
            "discount_code", "discount_percent", "discount_amount", "total", "created_at", "items",
        ]


class OrderStatusSerializer(serializers.ModelSerializer):
    """The only part of an order that can change once it is placed."""

    class Meta:
        model = Order
        fields = ["status"]
        extra_kwargs = {"status": {"required": True}}


class StatsFilterSerializer(serializers.Serializer):
    year = serializers.IntegerField(min_value=2000, max_value=2999, required=False)
    month = serializers.IntegerField(min_value=1, max_value=12, required=False)

    def validate(self, attrs):
        if "month" in attrs and "year" not in attrs:
            raise serializers.ValidationError({"year": "Required to filter by month."})
        return attrs


class NewOrderItemSerializer(serializers.Serializer):
    photo = serializers.IntegerField()
    size = serializers.ChoiceField(choices=list(PHOTO_PRICES))
    # Optional: carts saved before it was asked do not have it.
    orientation = serializers.ChoiceField(choices=OrderItem.Orientation.choices, required=False)
    quantity = serializers.IntegerField(min_value=1)

    def validate_quantity(self, value):
        limit = AppSettings.load().max_quantity
        if value > limit:
            raise serializers.ValidationError(f"Ensure this value is less than or equal to {limit}.")
        return value


class NewOrderSerializer(serializers.ModelSerializer):
    """Places an order. Prices always come from PHOTO_PRICES, never from the client."""

    items = NewOrderItemSerializer(many=True, allow_empty=False, max_length=100)
    # A code that was checked in the checkout. It is used up when the order is saved.
    discount_code = serializers.CharField(max_length=50, required=False, allow_blank=True, write_only=True)

    class Meta:
        model = Order
        fields = ["first_name", "last_name", "email", "phone", "items", "discount_code"]

    def validate(self, attrs):
        ids = {item["photo"] for item in attrs["items"]}
        photos = Photo.objects.in_bulk(ids)
        missing = sorted(ids - photos.keys())
        if missing:
            raise serializers.ValidationError({
                "detail": "Some photos in your cart are no longer available.",
                "unavailable_photos": missing,
            })
        for item in attrs["items"]:
            item["photo"] = photos[item["photo"]]
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        items = validated_data.pop("items")
        code_text = validated_data.pop("discount_code", "").strip()
        subtotal = sum(PHOTO_PRICES[item["size"]] * item["quantity"] for item in items)
        discount = {}
        if code_text:
            # Inside the transaction: if anything below fails, the use is given back.
            code = DiscountCode.use(code_text)
            if not code:
                raise serializers.ValidationError({"discount_code": [INVALID_CODE]})
            amount = (subtotal * code.percentage / 100).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
            discount = {
                "discount": code,
                "discount_code": code.code,
                "discount_percent": code.percentage,
                "discount_amount": amount,
            }
        order = Order.objects.create(
            total=subtotal - discount.get("discount_amount", 0),
            **discount,
            **validated_data,
        )
        OrderItem.objects.bulk_create(
            OrderItem(
                order=order,
                photo=item["photo"],
                photo_name=item["photo"].name,
                photo_url=item["photo"].url,
                size=item["size"],
                orientation=item.get("orientation", ""),
                unit_price=PHOTO_PRICES[item["size"]],
                quantity=item["quantity"],
            )
            for item in items
        )
        return order
