from decimal import Decimal

import pytest
from django.core.exceptions import ValidationError
from django.core.management import call_command
from django.db import IntegrityError
from django.utils import timezone

from apps.orders.models import Order, OrderItem

pytestmark = pytest.mark.django_db


def test_migrations_are_up_to_date():
    call_command("makemigrations", "orders", check=True, dry_run=True, verbosity=0)


class TestOrder:
    def test_table_name(self):
        assert Order._meta.db_table == "orders"

    def test_number_and_str(self, make_order):
        order = make_order()
        assert order.number == f"ORD-{order.pk}"
        assert str(order) == order.number

    def test_defaults(self, make_order):
        before = timezone.now()
        order = make_order()
        assert order.status == "pending"
        assert order.user is None
        assert before <= order.created_at <= timezone.now()

    def test_statuses(self):
        assert [value for value, _ in Order.STATUS_CHOICES] == ["pending", "completed", "cancelled"]

    @pytest.mark.parametrize(
        "field, value",
        [
            ("first_name", ""),
            ("first_name", "x" * 151),
            ("last_name", ""),
            ("last_name", "x" * 151),
            ("email", "not an email"),
            ("phone", ""),
            ("phone", "1" * 31),
            ("status", "lost"),
            ("total", Decimal("1.234")),
            ("total", Decimal("123456789.00")),
        ],
    )
    def test_rejects_invalid_fields(self, make_order, field, value):
        order = make_order()
        setattr(order, field, value)
        with pytest.raises(ValidationError) as error:
            order.full_clean()
        assert list(error.value.message_dict) == [field]

    def test_newest_first(self, make_order):
        first, second = make_order(), make_order()
        assert list(Order.objects.all()) == [second, first]

    def test_belongs_to_a_user(self, make_order, member):
        order = make_order(user=member)
        assert list(member.orders.all()) == [order]

    def test_survives_deleting_the_user(self, make_order, member):
        order = make_order(user=member)
        member.delete()
        order.refresh_from_db()
        assert order.user is None


class TestOrderItem:
    def test_table_name(self):
        assert OrderItem._meta.db_table == "order_items"

    @pytest.mark.parametrize(
        "price, quantity, subtotal", [("3.00", 3, "9.00"), ("0.10", 3, "0.30"), ("45.00", 99, "4455.00")]
    )
    def test_subtotal(self, price, quantity, subtotal):
        assert OrderItem(unit_price=Decimal(price), quantity=quantity).subtotal == Decimal(subtotal)

    def test_str(self):
        assert str(OrderItem(quantity=3, photo_name="Beach", size="4x6")) == "3 x Beach (4x6)"

    def test_keeps_the_order_they_were_added_in(self, make_order):
        order = make_order(items=[{"photo_name": "B"}, {"photo_name": "A"}, {"photo_name": "C"}])
        assert [item.photo_name for item in order.items.all()] == ["B", "A", "C"]

    def test_quantity_cannot_be_negative(self, make_order):
        with pytest.raises(IntegrityError):
            make_order(items=[{"quantity": -1}])

    def test_is_deleted_with_its_order(self, make_order):
        make_order(items=[{}]).delete()
        assert not OrderItem.objects.exists()

    def test_survives_deleting_the_photo(self, make_order, make_photo):
        photo = make_photo(name="Beach")
        order = make_order(items=[{"photo": photo, "photo_name": "Beach"}])
        photo.delete()
        item = order.items.get()
        assert item.photo is None
        assert item.photo_name == "Beach"

    def test_survives_deleting_the_album(self, make_order, make_photo):
        photo = make_photo()
        order = make_order(items=[{"photo": photo}])
        photo.album.delete()
        assert order.items.get().photo is None
