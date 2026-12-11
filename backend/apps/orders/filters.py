import re

from django_filters import rest_framework as filters

from .models import Order


class OrderFilter(filters.FilterSet):
    number = filters.CharFilter(method="filter_number")
    first_name = filters.CharFilter(lookup_expr="icontains")
    last_name = filters.CharFilter(lookup_expr="icontains")
    email = filters.CharFilter(lookup_expr="icontains")

    class Meta:
        model = Order
        fields = ["number", "first_name", "last_name", "email"]

    def filter_number(self, queryset, name, value):
        """Accepts "ORD-12", "ord-12" and "12"."""
        match = re.fullmatch(r"(?:ORD-?)?([0-9]+)", value.strip(), re.IGNORECASE)
        return queryset.filter(pk=int(match[1])) if match else queryset.none()
