"""
Responses of the orders that no serializer produces. Keep them equal to what
views.py and stats.py return.
"""

from drf_spectacular.utils import inline_serializer
from rest_framework import serializers

from .models import Order
from .serializers import OrderSerializer


class CreatedOrderSerializer(OrderSerializer):
    email_sent = serializers.BooleanField(help_text="Whether the confirmation email was sent.")

    class Meta(OrderSerializer.Meta):
        fields = [*OrderSerializer.Meta.fields, "email_sent"]


PrintSizeSerializer = inline_serializer(
    "PrintSize",
    {"size": serializers.CharField(), "price": serializers.DecimalField(max_digits=8, decimal_places=2)},
    many=True,
)

# Sent as a plain schema: a serializer would show `status` as optional in a PATCH.
ORDER_STATUS_REQUEST = {
    "type": "object",
    "properties": {"status": {"type": "string", "enum": [value for value, _ in Order.STATUS_CHOICES]}},
    "required": ["status"],
}


def _money():
    return serializers.DecimalField(max_digits=12, decimal_places=2)


def _status_counts():
    return {value: serializers.IntegerField() for value, _ in Order.STATUS_CHOICES}


OrderStatsSerializer = inline_serializer(
    "OrderStats",
    {
        "months": serializers.ListField(child=serializers.CharField(), help_text="Months with orders, as YYYY-MM."),
        "statuses": inline_serializer("StatusCounts", _status_counts()),
        "sales": _money(),
        "customers": serializers.IntegerField(),
        "average_sale": _money(),
        "timeline": inline_serializer(
            "TimelineEntry", {"date": serializers.DateField(), **_status_counts(), "sales": _money()}, many=True
        ),
        "top_photos": inline_serializer(
            "TopPhoto", {"name": serializers.CharField(), "sold": serializers.IntegerField()}, many=True
        ),
    },
)
