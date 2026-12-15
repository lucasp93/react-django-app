import pytest

from apps.orders.filters import OrderFilter
from apps.orders.models import Order

pytestmark = pytest.mark.django_db


@pytest.fixture
def orders(make_order):
    return {
        "carla": make_order(),
        "bob": make_order(first_name="Bob", last_name="Stone", email="bob@other.org"),
    }


def found(**params):
    return list(OrderFilter(params, queryset=Order.objects.all()).qs)


@pytest.mark.parametrize("template", ["ORD-{}", "ord-{}", "Ord-{}", "ORD{}", "{}", "  ORD-{}  ", "000{}"])
def test_number_formats(orders, template):
    assert found(number=template.format(orders["carla"].pk)) == [orders["carla"]]


@pytest.mark.parametrize("template", ["nope", "ORD-", "-{}", "{}x", "X-{}", "{}.0", "9" * 30])
def test_unknown_numbers(orders, template):
    assert found(number=template.format(orders["carla"].pk)) == []


def test_number_is_exact(orders):
    assert found(number=f"{orders['carla'].pk}0") == []


@pytest.mark.parametrize(
    "field, value, expected",
    [
        ("first_name", "carl", "carla"),
        ("first_name", "OB", "bob"),
        ("last_name", "STO", "bob"),
        ("email", "other.org", "bob"),
        ("email", "CARLA@", "carla"),
    ],
)
def test_text_filters_are_partial_and_ignore_case(orders, field, value, expected):
    assert found(**{field: value}) == [orders[expected]]


def test_filters_combine(orders):
    assert found(first_name="carla", last_name="stone") == []
    assert found(first_name="bob", last_name="stone") == [orders["bob"]]


def test_empty_filters_return_everything(orders):
    assert found(number="", first_name="", last_name="", email="") == [orders["bob"], orders["carla"]]
