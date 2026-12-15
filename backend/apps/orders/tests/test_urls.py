import pytest
from django.urls import resolve, reverse

from apps.orders.views import OrderViewSet


@pytest.mark.parametrize(
    "name, kwargs, path, actions",
    [
        ("order-list", {}, "/api/orders/", {"get": "list", "post": "create"}),
        # Orders cannot be replaced or deleted, so there is no put or delete.
        ("order-detail", {"pk": 7}, "/api/orders/7/", {"get": "retrieve", "patch": "partial_update"}),
        ("order-sizes", {}, "/api/orders/sizes/", {"get": "sizes"}),
        ("order-mine", {}, "/api/orders/mine/", {"get": "mine"}),
        ("order-stats", {}, "/api/orders/stats/", {"get": "stats"}),
    ],
)
def test_route(name, kwargs, path, actions):
    assert reverse(name, kwargs=kwargs) == path
    match = resolve(path)
    assert match.url_name == name
    assert match.func.cls is OrderViewSet
    assert {method: action for method, action in match.func.actions.items() if method != "head"} == actions
