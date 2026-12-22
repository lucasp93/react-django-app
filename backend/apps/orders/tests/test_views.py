from datetime import datetime, timezone
from smtplib import SMTPRecipientsRefused

import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext

from apps.orders.models import Order

pytestmark = pytest.mark.django_db

URL = "/api/orders/"
MINE_URL = f"{URL}mine/"
SIZES_URL = f"{URL}sizes/"
STATS_URL = f"{URL}stats/"


def detail(order):
    return f"{URL}{order.pk}/"


def numbers(response):
    assert response.status_code == 200
    return [order["number"] for order in response.json()]


@pytest.fixture
def photos(make_photo):
    return make_photo(name="Beach"), make_photo(name="Forest")


@pytest.fixture
def place(api, photos):
    def post(client=None, request_options=None, **overrides):
        data = {
            "first_name": "Carla",
            "last_name": "Diaz",
            "email": "carla@example.com",
            "phone": "555 1234",
            "items": [
                {"photo": photos[0].pk, "size": "4x6", "quantity": 3},
                {"photo": photos[1].pk, "size": "8x10", "quantity": 1},
            ],
            **overrides,
        }
        return (client or api).post(URL, data, format="json", **(request_options or {}))

    return post


class TestCreate:
    def test_guest_order_is_saved(self, place):
        response = place()
        assert response.status_code == 201
        order = Order.objects.get()
        body = response.json()
        assert (body["number"], body["total"], body["status"]) == (order.number, "21.00", "pending")
        assert body["email_sent"] is True
        assert [item["photo_name"] for item in body["items"]] == ["Beach", "Forest"]
        assert order.user is None

    def test_guest_order_is_emailed_to_the_client(self, place, mailoutbox):
        number = place().json()["number"]
        [message] = mailoutbox
        assert message.to == ["carla@example.com"]
        for text in ("3 x Beach (4x6 in): $9.00", "1 x Forest (8x10 in): $12.00", "Total: $21.00"):
            assert text in message.body
        assert number in message.subject

    def test_client_cannot_set_prices(self, place, photos):
        items = [{"photo": photos[0].pk, "size": "16x20", "quantity": 1, "unit_price": "0.01"}]
        body = place(items=items, total="0.01").json()
        assert body["total"] == "45.00"
        assert body["items"][0]["unit_price"] == "45.00"

    def test_client_cannot_set_the_status(self, place):
        assert place(status="completed").json()["status"] == "pending"
        assert Order.objects.get().status == "pending"

    def test_client_cannot_order_as_someone_else(self, place, member):
        place(user=member.pk)
        assert Order.objects.get().user is None

    @pytest.mark.parametrize(
        "field, value",
        [("first_name", ""), ("last_name", ""), ("phone", ""), ("email", "nope"), ("items", [])],
    )
    def test_invalid_details_are_400(self, place, mailoutbox, field, value):
        response = place(**{field: value})
        assert response.status_code == 400
        assert field in response.json()
        assert not Order.objects.exists()
        assert mailoutbox == []

    @pytest.mark.parametrize("change", [{"quantity": 0}, {"quantity": 100}, {"size": "1x1"}])
    def test_invalid_item_is_400(self, place, photos, mailoutbox, change):
        assert place(items=[{"photo": photos[0].pk, "size": "4x6", "quantity": 1, **change}]).status_code == 400
        assert not Order.objects.exists()
        assert mailoutbox == []

    def test_reports_photos_that_no_longer_exist(self, place, photos):
        missing = photos[1].pk
        items = [{"photo": pk, "size": "4x6", "quantity": 1} for pk in (photos[0].pk, missing)]
        photos[1].delete()
        response = place(items=items)
        assert response.status_code == 400
        assert response.json()["unavailable_photos"] == [str(missing)]
        assert not Order.objects.exists()

    def test_is_kept_when_the_email_fails(self, place, monkeypatch, caplog):
        def fail(*args, **kwargs):
            raise SMTPRecipientsRefused({})

        monkeypatch.setattr("apps.orders.emails.EmailMessage.send", fail)
        response = place()
        assert response.status_code == 201
        assert response.json()["email_sent"] is False
        assert Order.objects.count() == 1
        assert "could not be sent" in caplog.text

    def test_survives_deleting_the_photo_and_the_user(self, place, as_member, member, photos):
        place(as_member)
        photos[0].delete()
        member.delete()
        assert [item.photo_name for item in Order.objects.get().items.all()] == ["Beach", "Forest"]

    @pytest.mark.parametrize("client", ["as_member", "as_editor", "as_admin"])
    def test_every_role_can_order(self, request, place, client):
        assert place(request.getfixturevalue(client)).status_code == 201

    def test_invalid_token_is_401(self, api, place):
        api.credentials(HTTP_AUTHORIZATION="Token stale")
        assert place().status_code == 401
        assert not Order.objects.exists()


class TestProfileCompletion:
    def test_links_the_order_to_the_user(self, place, as_member, member):
        place(as_member)
        assert Order.objects.get().user == member

    def test_fills_an_empty_profile(self, place, as_member, member):
        place(as_member)
        member.refresh_from_db()
        assert (member.first_name, member.last_name, member.phone) == ("Carla", "Diaz", "555 1234")

    @pytest.mark.parametrize("field", ["first_name", "last_name", "phone"])
    def test_keeps_details_the_account_had(self, place, client_for, make_user, field):
        user = make_user(**{field: "Own"})
        place(client_for(user))
        user.refresh_from_db()
        expected = {"first_name": "Carla", "last_name": "Diaz", "phone": "555 1234", field: "Own"}
        assert {name: getattr(user, name) for name in expected} == expected

    def test_leaves_a_complete_profile_alone(self, place, client_for, make_user):
        user = make_user(first_name="Own", last_name="Name", phone="999")
        saved_at = user.updated_at
        place(client_for(user))
        user.refresh_from_db()
        assert (user.first_name, user.last_name, user.phone, user.updated_at) == ("Own", "Name", "999", saved_at)

    def test_never_changes_the_email_or_role(self, place, as_member, member):
        email = member.email
        place(as_member)
        member.refresh_from_db()
        assert (member.email, member.role) == (email, "user")


class TestThrottle:
    def test_allows_twenty_per_hour(self, place):
        assert [place().status_code for _ in range(21)] == [201] * 20 + [429]
        assert Order.objects.count() == 20

    def test_does_not_limit_reading(self, api, place):
        for _ in range(21):
            place(items=[])
        assert place().status_code == 429
        assert api.get(SIZES_URL).status_code == 200

    def test_more_accounts_do_not_give_more_orders(self, place, api, as_member, as_editor):
        for number in range(20):
            place(as_member if number % 2 else as_editor, items=[])
        for client in (as_member, as_editor, api):
            assert place(client).status_code == 429
        assert not Order.objects.exists()

    def test_is_per_client_address(self, place, as_member):
        for _ in range(20):
            place(as_member, items=[])
        assert place(as_member, request_options={"REMOTE_ADDR": "10.0.0.2"}).status_code == 201

    def test_cannot_be_bypassed_with_a_header(self, place):
        statuses = [
            place(items=[], request_options={"HTTP_X_FORWARDED_FOR": f"1.1.1.{n}"}).status_code for n in range(21)
        ]
        assert statuses[-1] == 429


class TestSizes:
    @pytest.mark.parametrize("client", ["api", "as_member", "as_admin"])
    def test_are_public(self, request, client):
        response = request.getfixturevalue(client).get(SIZES_URL)
        assert response.status_code == 200
        assert response.json() == [
            {"size": "4x6", "price": "3.00"},
            {"size": "5x7", "price": "5.00"},
            {"size": "8x10", "price": "12.00"},
            {"size": "8x12", "price": "15.00"},
            {"size": "11x14", "price": "25.00"},
            {"size": "12x18", "price": "30.00"},
            {"size": "16x20", "price": "45.00"},
            {"size": "20x30", "price": "75.00"},
            {"size": "24x36", "price": "95.00"},
        ]


class TestMine:
    def test_only_own_orders_newest_first(self, as_member, member, editor, make_order):
        first, second = make_order(user=member), make_order(user=member)
        make_order(user=editor)
        make_order(email=member.email)  # A guest typing the user's email does not make it theirs.
        assert numbers(as_member.get(MINE_URL)) == [second.number, first.number]

    def test_includes_the_items(self, as_member, member, make_order):
        make_order(user=member, items=[{}, {}])
        assert len(as_member.get(MINE_URL).json()[0]["items"]) == 2

    def test_admins_also_see_only_their_own(self, as_admin, make_order):
        make_order()
        assert numbers(as_admin.get(MINE_URL)) == []

    def test_requires_login(self, api):
        assert api.get(MINE_URL).status_code == 401

    @pytest.mark.parametrize("method", ["post", "put", "patch", "delete"])
    def test_is_read_only(self, as_member, method):
        assert getattr(as_member, method)(MINE_URL).status_code in (403, 405)


class TestAdminList:
    @pytest.fixture
    def orders(self, make_order):
        return make_order(), make_order(first_name="Bob", last_name="Stone", email="bob@other.org")

    def test_newest_first(self, as_admin, orders):
        assert numbers(as_admin.get(URL)) == [orders[1].number, orders[0].number]

    @pytest.mark.parametrize(
        "params", [{"first_name": "carl"}, {"last_name": "dia"}, {"email": "carla@"}]
    )
    def test_filters(self, as_admin, orders, params):
        assert numbers(as_admin.get(URL, params)) == [orders[0].number]

    def test_filters_by_number(self, as_admin, orders):
        assert numbers(as_admin.get(URL, {"number": orders[0].number})) == [orders[0].number]

    def test_retrieve(self, as_admin, orders):
        response = as_admin.get(detail(orders[0]))
        assert response.status_code == 200
        assert response.json()["number"] == orders[0].number

    def test_unknown_is_404(self, as_admin):
        assert as_admin.get(f"{URL}999999/").status_code == 404

    def test_query_count_does_not_grow(self, as_admin, make_order):
        def queries():
            with CaptureQueriesContext(connection) as context:
                assert as_admin.get(URL).status_code == 200
            return len(context)

        make_order(items=[{}])
        before = queries()
        for _ in range(4):
            make_order(items=[{}, {}])
        assert queries() == before

    @pytest.mark.parametrize("client, status", [("api", 401), ("as_member", 403), ("as_editor", 403)])
    def test_only_admins(self, request, orders, client, status):
        user_client = request.getfixturevalue(client)
        assert user_client.get(URL).status_code == status
        assert user_client.get(detail(orders[0])).status_code == status

    def test_owner_cannot_use_the_admin_detail(self, as_member, member, make_order):
        assert as_member.get(detail(make_order(user=member))).status_code == 403


class TestStatusChange:
    @pytest.mark.parametrize("status", ["pending", "completed", "cancelled"])
    def test_admin_changes_it(self, as_admin, make_order, status):
        order = make_order(items=[{}, {}])
        response = as_admin.patch(detail(order), {"status": status}, format="json")
        assert response.status_code == 200
        assert response.json()["status"] == status
        assert len(response.json()["items"]) == 2
        order.refresh_from_db()
        assert order.status == status

    def test_changes_nothing_else(self, as_admin, make_order):
        order = make_order()
        response = as_admin.patch(detail(order), {"status": "completed", "total": "0.01"}, format="json")
        assert response.json()["total"] == "21.00"
        order.refresh_from_db()
        assert str(order.total) == "21.00"

    @pytest.mark.parametrize("data", [{}, {"status": ""}, {"status": "lost"}])
    def test_invalid_is_400(self, as_admin, make_order, data):
        assert as_admin.patch(detail(make_order()), data, format="json").status_code == 400

    @pytest.mark.parametrize("method", ["put", "delete"])
    def test_orders_cannot_be_replaced_or_deleted(self, as_admin, make_order, method):
        order = make_order()
        assert getattr(as_admin, method)(detail(order)).status_code == 405
        assert Order.objects.filter(pk=order.pk).exists()

    @pytest.mark.parametrize("client, status", [("api", 401), ("as_member", 403), ("as_editor", 403)])
    def test_only_admins(self, request, make_order, member, client, status):
        order = make_order(user=member)
        response = request.getfixturevalue(client).patch(detail(order), {"status": "cancelled"}, format="json")
        assert response.status_code == status
        order.refresh_from_db()
        assert order.status == "pending"

    def test_unknown_is_404(self, as_admin):
        assert as_admin.patch(f"{URL}999999/", {"status": "completed"}, format="json").status_code == 404


class TestStats:
    @pytest.mark.parametrize("client, status", [("api", 401), ("as_member", 403), ("as_editor", 403)])
    def test_only_admins(self, request, client, status):
        assert request.getfixturevalue(client).get(STATS_URL).status_code == status

    def test_without_filters(self, as_admin):
        response = as_admin.get(STATS_URL)
        assert response.status_code == 200
        assert set(response.json()) == {
            "months", "statuses", "sales", "customers", "average_sale", "timeline", "top_photos",
        }
        assert len(response.json()["timeline"]) == 12

    def test_passes_the_filters(self, as_admin, make_order):
        make_order(status="completed", created_at=datetime(2024, 2, 10, tzinfo=timezone.utc))
        make_order(status="completed", created_at=datetime(2024, 3, 10, tzinfo=timezone.utc))
        body = as_admin.get(STATS_URL, {"year": 2024, "month": 2}).json()
        assert (body["sales"], len(body["timeline"])) == ("21.00", 29)

    @pytest.mark.parametrize(
        "params",
        [{"month": 5}, {"year": 2026, "month": 13}, {"year": 0}, {"year": 9999}, {"year": "x"}],
    )
    def test_invalid_filters_are_400(self, as_admin, params):
        assert as_admin.get(STATS_URL, params).status_code == 400

    @pytest.mark.parametrize(
        "tz, month",
        [
            ("America/Argentina/Buenos_Aires", "2026-02"),
            ("UTC", "2026-03"),
            (None, "2026-03"),
            ("", "2026-03"),
            ("nope", "2026-03"),
            ("../etc", "2026-03"),
            ("America", "2026-03"),
            ("x" * 300, "2026-03"),
        ],
    )
    def test_uses_the_browser_time_zone_or_utc(self, as_admin, make_order, tz, month):
        # 01:00 on the 1st in UTC is still the previous month in Buenos Aires.
        make_order(created_at=datetime(2026, 3, 1, 1, tzinfo=timezone.utc))
        params = {} if tz is None else {"tz": tz}
        assert as_admin.get(STATS_URL, params).json()["months"] == [month]

    def test_an_unreadable_time_zone_falls_back_to_utc(self, as_admin, monkeypatch):
        # Some systems raise OSError for names that are not valid file names.
        def unreadable(key):
            raise OSError("File name too long")

        monkeypatch.setattr("apps.orders.views.ZoneInfo", unreadable)
        assert as_admin.get(STATS_URL, {"tz": "anything"}).status_code == 200
