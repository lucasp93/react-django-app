from django.db import transaction
from rest_framework import serializers

from ..photos.models import Photo
from .models import Order, OrderItem
from .pricing import PHOTO_PRICES


class OrderItemSerializer(serializers.ModelSerializer):
    subtotal = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)

    class Meta:
        model = OrderItem
        fields = ["id", "photo", "photo_name", "photo_url", "size", "unit_price", "quantity", "subtotal"]


class OrderSerializer(serializers.ModelSerializer):
    number = serializers.CharField(read_only=True)
    items = OrderItemSerializer(many=True, read_only=True)

    class Meta:
        model = Order
        fields = ["id", "number", "first_name", "last_name", "email", "phone", "total", "created_at", "items"]


class NewOrderItemSerializer(serializers.Serializer):
    photo = serializers.IntegerField()
    size = serializers.ChoiceField(choices=list(PHOTO_PRICES))
    quantity = serializers.IntegerField(min_value=1, max_value=99)


class NewOrderSerializer(serializers.ModelSerializer):
    """Places an order. Prices always come from PHOTO_PRICES, never from the client."""

    items = NewOrderItemSerializer(many=True, allow_empty=False, max_length=100)

    class Meta:
        model = Order
        fields = ["first_name", "last_name", "email", "phone", "items"]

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
        order = Order.objects.create(
            total=sum(PHOTO_PRICES[item["size"]] * item["quantity"] for item in items),
            **validated_data,
        )
        OrderItem.objects.bulk_create(
            OrderItem(
                order=order,
                photo=item["photo"],
                photo_name=item["photo"].name,
                photo_url=item["photo"].url,
                size=item["size"],
                unit_price=PHOTO_PRICES[item["size"]],
                quantity=item["quantity"],
            )
            for item in items
        )
        return order
