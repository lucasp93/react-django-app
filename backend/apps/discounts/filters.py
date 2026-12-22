import re

from django.db.models import Q, Value
from django.db.models.functions import Replace
from django_filters import rest_framework as filters

from .models import DiscountCode, not_expired


class DiscountCodeFilter(filters.FilterSet):
    code = filters.CharFilter(method="filter_code")
    status = filters.ChoiceFilter(
        choices=[(DiscountCode.STATUS_UNUSED, "Unused"), (DiscountCode.STATUS_USED, "Used")], method="filter_status"
    )
    username = filters.CharFilter(field_name="username", lookup_expr="icontains")
    percentage = filters.NumberFilter()
    order = filters.CharFilter(method="filter_order")

    class Meta:
        model = DiscountCode
        fields = ["code", "status", "username", "percentage", "order"]

    def filter_code(self, queryset, name, value):
        # Ignoring the dash and the case, so that a part of a code can be typed.
        wanted = re.sub(r"[\s-]", "", value).upper()
        return queryset.annotate(bare_code=Replace("code", Value("-"), Value(""))).filter(bare_code__contains=wanted)

    def filter_status(self, queryset, name, value):
        usable = Q(uses_left__gt=0) & not_expired()
        return queryset.filter(~usable if value == DiscountCode.STATUS_USED else usable)

    def filter_order(self, queryset, name, value):
        """Accepts "ORD-12", "ord-12" and "12"."""
        match = re.fullmatch(r"(?:ORD-?)?([0-9]+)", value.strip(), re.IGNORECASE)
        return queryset.filter(order_id=int(match[1])) if match else queryset.none()
