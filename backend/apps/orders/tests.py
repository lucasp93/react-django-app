from smtplib import SMTPRecipientsRefused
from unittest.mock import patch

from django.core import mail
from django.core.cache import cache
from django.test import TestCase
from rest_framework.authtoken.models import Token
from rest_framework.test import APIClient

from apps.albums.models import Album
from apps.photos.models import Photo
from apps.users.models import User

from .models import Order


class OrderTestCase(TestCase):
    def setUp(self):
        cache.clear()  # Throttle counters live in the cache.
        self.addCleanup(cache.clear)
        album = Album.objects.create(name="Album", event="family", author="Ann")
        self.photo, self.other = (
            Photo.objects.create(name=name, author="Ann", url="https://example.com/a.jpg", album=album)
            for name in ("Beach", "Forest")
        )

    def client_for(self, **fields):
        user = User.objects.create_user(**{"username": "u", "email": "u@example.com", "password": "pw", **fields})
        client = APIClient()
        client.credentials(HTTP_AUTHORIZATION=f"Token {Token.objects.create(user=user).key}")
        return client, user

    def order(self, client=None, **overrides):
        data = {
            "first_name": "Carla",
            "last_name": "Diaz",
            "email": "carla@example.com",
            "phone": "555 1234",
            "items": [
                {"photo": self.photo.pk, "size": "4x6", "quantity": 3},
                {"photo": self.other.pk, "size": "8x10", "quantity": 1},
            ],
            **overrides,
        }
        return (client or APIClient()).post("/api/orders/", data, format="json")


class PlaceOrderTests(OrderTestCase):
    def test_guest_order_is_saved_and_emailed_to_the_client(self):
        response = self.order()
        self.assertEqual(response.status_code, 201, response.data)
        order = Order.objects.get()
        self.assertEqual(response.data["number"], f"ORD-{order.pk}")
        self.assertEqual(response.data["total"], "21.00")
        self.assertTrue(response.data["email_sent"])
        self.assertIsNone(order.user)

        [message] = mail.outbox
        self.assertEqual(message.to, ["carla@example.com"])
        for text in (order.number, "3 x Beach (4x6 in): $9.00", "1 x Forest (8x10 in): $12.00", "Total: $21.00"):
            self.assertIn(text, message.subject + message.body)

    def test_client_cannot_set_prices(self):
        items = [{"photo": self.photo.pk, "size": "16x20", "quantity": 1, "unit_price": "0.01"}]
        response = self.order(items=items, total="0.01")
        self.assertEqual(response.data["total"], "45.00")
        self.assertEqual(response.data["items"][0]["unit_price"], "45.00")

    def test_rejects_invalid_orders(self):
        item = {"photo": self.photo.pk, "size": "4x6", "quantity": 1}
        for overrides in (
            {"items": []},
            {"items": [{**item, "quantity": 0}]},
            {"items": [{**item, "quantity": 100}]},
            {"items": [{**item, "size": "1x1"}]},
            {"first_name": ""},
            {"last_name": ""},
            {"phone": ""},
            {"email": "nope"},
        ):
            self.assertEqual(self.order(**overrides).status_code, 400, overrides)
        self.assertFalse(Order.objects.exists())
        self.assertEqual(mail.outbox, [])

    def test_reports_photos_that_no_longer_exist(self):
        missing = self.other.pk
        self.other.delete()
        response = self.order(items=[
            {"photo": self.photo.pk, "size": "4x6", "quantity": 1},
            {"photo": missing, "size": "4x6", "quantity": 1},
        ])
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json()["unavailable_photos"], [str(missing)])
        self.assertFalse(Order.objects.exists())

    def test_order_is_kept_when_the_email_fails(self):
        with (
            patch("apps.orders.emails.EmailMessage.send", side_effect=SMTPRecipientsRefused({})),
            self.assertLogs("apps.orders.emails", "ERROR"),
        ):
            response = self.order()
        self.assertEqual(response.status_code, 201)
        self.assertFalse(response.data["email_sent"])
        self.assertEqual(Order.objects.count(), 1)

    def test_order_survives_deleting_the_photo_and_the_user(self):
        client, user = self.client_for()
        self.order(client)
        self.photo.delete()
        user.delete()
        order = Order.objects.get()
        self.assertEqual([item.photo_name for item in order.items.all()], ["Beach", "Forest"])

    def test_logged_in_order_fills_only_missing_profile_details(self):
        client, user = self.client_for(first_name="Own")
        self.order(client)
        user.refresh_from_db()
        self.assertEqual(Order.objects.get().user, user)
        self.assertEqual((user.first_name, user.last_name, user.phone), ("Own", "Diaz", "555 1234"))
        self.assertEqual(user.email, "u@example.com")

    def test_is_rate_limited(self):
        self.assertEqual([self.order().status_code for _ in range(21)], [201] * 20 + [429])


class OrderAdminTests(OrderTestCase):
    def setUp(self):
        super().setUp()
        self.admin, _ = self.client_for(username="boss", email="boss@example.com", role="admin")
        self.carla = self.order().data["number"]
        self.bob = self.order(first_name="Bob", last_name="Stone", email="bob@other.org").data["number"]

    def numbers(self, **params):
        return [order["number"] for order in self.admin.get("/api/orders/", params).data]

    def test_only_admins_can_see_orders(self):
        member, _ = self.client_for()
        detail = f"/api/orders/{Order.objects.first().pk}/"
        for url in ("/api/orders/", detail):
            self.assertEqual(APIClient().get(url).status_code, 401)
            self.assertEqual(member.get(url).status_code, 403)
            self.assertEqual(self.admin.get(url).status_code, 200)

    def test_newest_first(self):
        self.assertEqual(self.numbers(), [self.bob, self.carla])

    def test_filters(self):
        for value in (self.carla, self.carla.lower(), self.carla.removeprefix("ORD-")):
            self.assertEqual(self.numbers(number=value), [self.carla])
        self.assertEqual(self.numbers(number="nope"), [])
        self.assertEqual(self.numbers(number="9" * 30), [])
        self.assertEqual(self.numbers(first_name="carl"), [self.carla])
        self.assertEqual(self.numbers(last_name="STO"), [self.bob])
        self.assertEqual(self.numbers(email="other.org"), [self.bob])
        self.assertEqual(self.numbers(first_name="carla", last_name="stone"), [])

    def test_sizes_are_public(self):
        sizes = APIClient().get("/api/orders/sizes/")
        self.assertEqual(sizes.status_code, 200)
        self.assertEqual(sizes.data[0], {"size": "4x6", "price": "3.00"})
