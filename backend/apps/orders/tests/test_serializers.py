from decimal import Decimal

import pytest

from apps.orders.models import Order, OrderItem
from apps.orders.pricing import PHOTO_PRICES
from apps.orders.serializers import (
    NewOrderItemSerializer,
    NewOrderSerializer,
    OrderItemSerializer,
    OrderSerializer,
    OrderStatusSerializer,
    StatsFilterSerializer,
)

pytestmark = pytest.mark.django_db


class TestOrderItemSerializer:
    def test_serializes_every_field(self, make_order, make_photo):
        photo = make_photo()
        item = make_order(items=[{"photo": photo, "quantity": 3}]).items.get()
        assert OrderItemSerializer(item).data == {
            "id": item.pk,
            "photo": photo.pk,
            "photo_name": "Beach",
            "photo_url": "https://example.com/beach.jpg",
            "size": "4x6",
            "orientation": "",
            "unit_price": "3.00",
            "quantity": 3,
            "subtotal": "9.00",
        }

    def test_deleted_photo_is_null(self, make_order):
        assert OrderItemSerializer(make_order(items=[{}]).items.get()).data["photo"] is None


class TestOrderSerializer:
    def test_serializes_every_field(self, make_order):
        order = make_order(items=[{}, {}])
        data = OrderSerializer(order).data
        assert set(data) == {
            "id", "number", "first_name", "last_name", "email", "phone", "status", "subtotal",
            "discount_code", "discount_percent", "discount_amount", "total", "created_at", "items",
        }
        assert (data["subtotal"], data["discount_code"], data["discount_percent"], data["discount_amount"]) == (
            "21.00", "", 0, "0.00",
        )
        assert (data["number"], data["status"], data["total"]) == (order.number, "pending", "21.00")
        assert len(data["items"]) == 2


class TestOrderStatusSerializer:
    @pytest.mark.parametrize("status", ["pending", "completed", "cancelled"])
    def test_changes_the_status(self, make_order, status):
        order = make_order()
        serializer = OrderStatusSerializer(order, data={"status": status})
        assert serializer.is_valid(), serializer.errors
        serializer.save()
        order.refresh_from_db()
        assert order.status == status

    @pytest.mark.parametrize("data", [{}, {"status": ""}, {"status": "lost"}, {"status": None}])
    def test_rejects_invalid_statuses(self, make_order, data):
        serializer = OrderStatusSerializer(make_order(), data=data)
        assert not serializer.is_valid()
        assert list(serializer.errors) == ["status"]

    def test_changes_nothing_else(self, make_order):
        order = make_order()
        serializer = OrderStatusSerializer(order, data={"status": "completed", "total": "0.01", "email": "x@x.io"})
        assert serializer.is_valid(), serializer.errors
        serializer.save()
        order.refresh_from_db()
        assert (str(order.total), order.email) == ("21.00", "carla@example.com")


class TestStatsFilterSerializer:
    @pytest.mark.parametrize(
        "data",
        [{}, {"year": 2026}, {"year": 2026, "month": 1}, {"year": 2026, "month": 12}, {"year": 2000}, {"year": 2999}],
    )
    def test_valid(self, data):
        serializer = StatsFilterSerializer(data=data)
        assert serializer.is_valid(), serializer.errors
        assert serializer.validated_data == data

    @pytest.mark.parametrize(
        "data, field",
        [
            ({"month": 5}, "year"),
            ({"year": 1999}, "year"),
            ({"year": 3000}, "year"),
            ({"year": "x"}, "year"),
            ({"year": 2026, "month": 0}, "month"),
            ({"year": 2026, "month": 13}, "month"),
        ],
    )
    def test_invalid(self, data, field):
        serializer = StatsFilterSerializer(data=data)
        assert not serializer.is_valid()
        assert list(serializer.errors) == [field]


class TestNewOrderItemSerializer:
    @pytest.mark.parametrize("size", ["4x6", "5x7", "8x10", "11x14", "16x20"])
    def test_accepts_every_size(self, size):
        assert NewOrderItemSerializer(data={"photo": 1, "size": size, "quantity": 1}).is_valid()

    @pytest.mark.parametrize("quantity", [1, 99])
    def test_accepts_the_quantity_limits(self, quantity):
        assert NewOrderItemSerializer(data={"photo": 1, "size": "4x6", "quantity": quantity}).is_valid()

    @pytest.mark.parametrize(
        "field, value",
        [("photo", "x"), ("size", "1x1"), ("size", ""), ("quantity", 0), ("quantity", 100), ("quantity", 1.5)],
    )
    def test_rejects_invalid_values(self, field, value):
        serializer = NewOrderItemSerializer(data={"photo": 1, "size": "4x6", "quantity": 1, field: value})
        assert not serializer.is_valid()
        assert list(serializer.errors) == [field]

    @pytest.mark.parametrize("field", ["photo", "size", "quantity"])
    def test_required_fields(self, field):
        data = {"photo": 1, "size": "4x6", "quantity": 1}
        del data[field]
        serializer = NewOrderItemSerializer(data=data)
        assert not serializer.is_valid()
        assert list(serializer.errors) == [field]


class TestNewOrderSerializer:
    @pytest.fixture
    def photo(self, make_photo):
        return make_photo(name="Beach")

    @pytest.fixture
    def valid(self, photo):
        return {
            "first_name": "Carla",
            "last_name": "Diaz",
            "email": "carla@example.com",
            "phone": "555 1234",
            "items": [{"photo": photo.pk, "size": "4x6", "quantity": 3}],
        }

    def save(self, data, **values):
        serializer = NewOrderSerializer(data=data)
        assert serializer.is_valid(), serializer.errors
        return serializer.save(**values)

    def test_copies_the_photo_and_its_price(self, valid, photo):
        item = self.save(valid).items.get()
        assert (item.photo, item.photo_name, item.photo_url) == (photo, "Beach", photo.url)
        assert (item.size, item.unit_price, item.quantity) == ("4x6", Decimal("3.00"), 3)

    def test_adds_up_the_total(self, valid, photo, make_photo):
        valid["items"] += [
            {"photo": make_photo().pk, "size": "8x10", "quantity": 1},
            {"photo": photo.pk, "size": "16x20", "quantity": 2},
        ]
        order = self.save(valid)
        assert order.total == Decimal("111.00")
        assert order.items.count() == 3

    def test_prices_come_from_the_price_list(self, valid, monkeypatch):
        monkeypatch.setitem(PHOTO_PRICES, "4x6", Decimal("7.50"))
        assert self.save(valid).total == Decimal("22.50")

    def test_ignores_prices_and_status_from_the_client(self, valid):
        valid["items"][0]["unit_price"] = "0.01"
        order = self.save({**valid, "total": "0.01", "status": "completed"})
        assert (order.total, order.status) == (Decimal("9.00"), "pending")
        assert order.items.get().unit_price == Decimal("3.00")

    def test_later_photo_changes_do_not_change_the_order(self, valid, photo):
        order = self.save(valid)
        photo.name, photo.url = "Coast", "https://example.com/coast.jpg"
        photo.save()
        item = order.items.get()
        assert item.photo_name == "Beach"
        assert item.photo_url != photo.url

    def test_takes_the_user_from_the_caller(self, valid, member):
        assert self.save(valid, user=member).user == member

    @pytest.mark.parametrize("field", ["first_name", "last_name", "email", "phone", "items"])
    def test_required_fields(self, valid, field):
        del valid[field]
        serializer = NewOrderSerializer(data=valid)
        assert not serializer.is_valid()
        assert list(serializer.errors) == [field]

    @pytest.mark.parametrize(
        "field, value",
        [
            ("first_name", ""),
            ("first_name", "x" * 151),
            ("last_name", ""),
            ("email", "nope"),
            ("phone", ""),
            ("phone", "1" * 31),
            ("items", []),
        ],
    )
    def test_rejects_invalid_values(self, valid, field, value):
        serializer = NewOrderSerializer(data={**valid, field: value})
        assert not serializer.is_valid()
        assert list(serializer.errors) == [field]

    @pytest.mark.parametrize("amount, is_valid", [(100, True), (101, False)])
    def test_allows_up_to_100_lines(self, valid, amount, is_valid):
        assert NewOrderSerializer(data={**valid, "items": valid["items"] * amount}).is_valid() is is_valid

    def test_lists_every_unavailable_photo_once_and_sorted(self, valid):
        valid["items"] += [{"photo": pk, "size": "4x6", "quantity": 1} for pk in (999999, 888888, 999999)]
        serializer = NewOrderSerializer(data=valid)
        assert not serializer.is_valid()
        assert serializer.errors["unavailable_photos"] == ["888888", "999999"]
        assert serializer.errors["detail"] == ["Some photos in your cart are no longer available."]

    def test_saves_nothing_when_the_items_fail(self, valid, monkeypatch):
        def fail(*args, **kwargs):
            raise RuntimeError("database problem")

        monkeypatch.setattr(OrderItem.objects, "bulk_create", fail)
        with pytest.raises(RuntimeError):
            self.save(valid)
        assert not Order.objects.exists()


@pytest.mark.django_db
class TestOrientation:
    def place(self, make_photo, **item):
        photo = make_photo()
        serializer = NewOrderSerializer(data={
            "first_name": "Carla", "last_name": "Diaz", "email": "carla@example.com", "phone": "555 1234",
            "items": [{"photo": photo.pk, "size": "4x6", "quantity": 1, **item}],
        })
        return serializer

    @pytest.mark.parametrize("fields, saved", [
        ({"orientation": "landscape"}, "landscape"), ({"orientation": "portrait"}, "portrait"), ({}, ""),
    ])
    def test_is_saved_with_the_item(self, make_photo, fields, saved):
        serializer = self.place(make_photo, **fields)
        assert serializer.is_valid(), serializer.errors
        assert serializer.save().items.get().orientation == saved

    def test_rejects_other_values(self, make_photo):
        assert not self.place(make_photo, orientation="diagonal").is_valid()
