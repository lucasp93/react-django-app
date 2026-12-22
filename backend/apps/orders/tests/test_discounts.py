"""Orders that use a discount code. The photos cost $21.00: 3 x $3.00 and 1 x $12.00."""

from decimal import Decimal

import pytest

from apps.discounts.models import DiscountCode
from apps.orders.models import Order

pytestmark = pytest.mark.django_db

URL = "/api/orders/"


@pytest.fixture
def place(api, make_photo):
    photos = [make_photo(name="Beach"), make_photo(name="Forest")]

    def post(code=None, client=None, items=None, **overrides):
        data = {
            "first_name": "Carla",
            "last_name": "Diaz",
            "email": "carla@example.com",
            "phone": "555 1234",
            "items": items
            or [{"photo": photos[0].pk, "size": "4x6", "quantity": 3}, {"photo": photos[1].pk, "size": "8x10", "quantity": 1}],
            **overrides,
        }
        if code is not None:
            data["discount_code"] = code
        return (client or api).post(URL, data, format="json")

    return post


def test_takes_the_percentage_off_the_total(place, make_code):
    code = make_code(percentage=30)
    response = place(code.code)
    assert response.status_code == 201
    body = response.json()
    assert (body["subtotal"], body["discount_code"], body["discount_percent"]) == ("21.00", code.code, 30)
    assert (body["discount_amount"], body["total"]) == ("6.30", "14.70")
    order = Order.objects.get()
    assert (order.discount, order.total, order.discount_amount) == (code, Decimal("14.70"), Decimal("6.30"))


def test_the_discount_is_rounded_to_cents(place, make_code, make_photo):
    photo = make_photo()
    code = make_code(percentage=33)
    response = place(code.code, items=[{"photo": photo.pk, "size": "4x6", "quantity": 1}])
    assert (response.json()["discount_amount"], response.json()["total"]) == ("0.99", "2.01")


def test_a_hundred_percent_makes_it_free(place, make_code):
    body = place(make_code(percentage=100).code).json()
    assert (body["discount_amount"], body["total"]) == ("21.00", "0.00")


def test_the_code_is_accepted_in_any_case_and_with_spaces(place, make_code):
    code = make_code()
    assert place(f"  {code.code.lower()} ").status_code == 201


def test_uses_up_a_single_use_code(place, make_code):
    code = make_code()
    assert place(code.code).status_code == 201
    code.refresh_from_db()
    assert (code.uses_left, code.status) == (0, "used")
    second = place(code.code)
    assert second.status_code == 400
    assert second.json() == {"discount_code": ["This code is not valid."]}
    assert Order.objects.count() == 1


def test_a_community_code_counts_down(place, make_code):
    code = make_code(max_uses=3)
    for expected in (2, 1):
        assert place(code.code).status_code == 201
        code.refresh_from_db()
        assert (code.uses_left, code.status) == (expected, "unused")
    assert place(code.code).status_code == 201
    code.refresh_from_db()
    assert (code.uses_left, code.status) == (0, "used")
    assert place(code.code).status_code == 400


def test_the_order_records_the_user(place, make_code, as_member, member):
    code = make_code()
    place(code.code, client=as_member)
    assert Order.objects.get().user == member


def test_an_unknown_code_fails_the_order(place):
    response = place("NOPE-NOPE")
    assert response.status_code == 400
    assert "discount_code" in response.json()
    assert Order.objects.count() == 0


def test_a_failed_order_does_not_use_the_code(place, make_code):
    code = make_code()
    response = place(code.code, items=[{"photo": 999999, "size": "4x6", "quantity": 1}])
    assert response.status_code == 400
    code.refresh_from_db()
    assert code.uses_left == 1


def test_an_empty_code_means_no_discount(place):
    body = place("").json()
    assert (body["discount_code"], body["discount_amount"], body["total"]) == ("", "0.00", "21.00")


def test_the_email_lists_the_discount(place, make_code, mailoutbox):
    code = make_code(percentage=30)
    place(code.code)
    [message] = mailoutbox
    assert f"Subtotal: $21.00\nDiscount {code.code} (30%): -$6.30\nTotal: $14.70" in message.body


def test_the_order_keeps_the_discount_when_the_code_is_deleted(place, make_code):
    code = make_code()
    place(code.code)
    DiscountCode.objects.all().delete()
    order = Order.objects.get()
    assert (order.discount, order.discount_code, order.discount_percent, order.total) == (None, code.code, 30, Decimal("14.70"))
