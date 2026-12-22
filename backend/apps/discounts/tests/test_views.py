import pytest
from rest_framework.throttling import ScopedRateThrottle

pytestmark = pytest.mark.django_db

URL = "/api/discount-codes/"
VALIDATE_URL = f"{URL}validate/"


def detail(code):
    return f"{URL}{code.pk}/"


def codes(response):
    assert response.status_code == 200
    return [item["code"] for item in response.json()]


def order_with(make_order, code, user=None):
    order = make_order(discount=code, discount_code=code.code, discount_percent=code.percentage)
    if user:
        order.user = user
        order.save()
    return order


class TestAccess:
    @pytest.mark.parametrize("method", ["get", "post"])
    def test_anonymous_and_members_cannot_use_the_admin_endpoints(self, api, as_member, method):
        assert getattr(api, method)(URL, {}).status_code == 401
        assert getattr(as_member, method)(URL, {}).status_code == 403

    def test_members_cannot_change_or_delete(self, as_member, make_code):
        code = make_code()
        assert as_member.patch(detail(code), {"percentage": 5}).status_code == 403
        assert as_member.delete(detail(code)).status_code == 403

    def test_editors_are_not_admins(self, as_editor):
        assert as_editor.get(URL).status_code == 403


class TestCreate:
    def test_creates_a_random_code(self, as_admin):
        response = as_admin.post(URL, {"percentage": 25, "max_uses": 3}, format="json")
        assert response.status_code == 201
        [item] = response.json()
        assert item["percentage"] == 25
        assert (item["max_uses"], item["uses_left"], item["status"]) == (3, 3, "unused")
        assert len(item["code"]) == 9
        assert (item["username"], item["order"], item["order_id"]) == (None, None, None)

    def test_creates_several(self, as_admin):
        response = as_admin.post(URL, {"percentage": 10, "max_uses": 1, "quantity": 5}, format="json")
        assert response.status_code == 201
        assert len({item["code"] for item in response.json()}) == 5

    @pytest.mark.parametrize("body", [
        {"percentage": 0, "max_uses": 1},
        {"percentage": 101, "max_uses": 1},
        {"percentage": 10, "max_uses": 0},
        {"percentage": 10, "max_uses": 1, "quantity": 0},
        {"percentage": 10, "max_uses": 1, "quantity": 51},
        {"max_uses": 1},
        {"percentage": 10, "max_uses": 2, "uses_left": 3},
    ])
    def test_rejects_invalid_data(self, as_admin, body):
        assert as_admin.post(URL, body, format="json").status_code == 400

    def test_the_code_cannot_be_chosen(self, as_admin):
        [item] = as_admin.post(URL, {"percentage": 10, "max_uses": 1, "code": "MINE"}, format="json").json()
        assert item["code"] != "MINE"


class TestEdit:
    def test_changes_percentage_and_uses(self, as_admin, make_code):
        code = make_code(max_uses=5)
        response = as_admin.patch(detail(code), {"percentage": 50, "max_uses": 8, "uses_left": 6}, format="json")
        assert response.status_code == 200
        body = response.json()
        assert (body["percentage"], body["max_uses"], body["uses_left"], body["code"]) == (50, 8, 6, code.code)

    def test_giving_uses_back_makes_a_used_code_unused(self, as_admin, make_code):
        code = make_code(max_uses=2, uses_left=0)
        assert as_admin.patch(detail(code), {"uses_left": 1}, format="json").json()["status"] == "unused"

    def test_uses_left_cannot_pass_the_total(self, as_admin, make_code):
        code = make_code(max_uses=2)
        assert as_admin.patch(detail(code), {"max_uses": 1}, format="json").status_code == 400
        assert as_admin.patch(detail(code), {"uses_left": 3}, format="json").status_code == 400

    def test_the_name_cannot_change(self, as_admin, make_code):
        code = make_code()
        as_admin.patch(detail(code), {"code": "OTHER"}, format="json")
        code.refresh_from_db()
        assert code.code != "OTHER"


class TestDelete:
    def test_deletes_and_keeps_the_orders_that_used_it(self, as_admin, make_code, make_order):
        code = make_code()
        order = order_with(make_order, code)
        assert as_admin.delete(detail(code)).status_code == 204
        order.refresh_from_db()
        assert (order.discount, order.discount_code, order.discount_percent) == (None, code.code, 30)


class TestList:
    def test_shows_the_user_and_order_of_the_latest_use(self, as_admin, make_code, make_order, member):
        code = make_code(max_uses=3, uses_left=1)
        order_with(make_order, code)
        latest = order_with(make_order, code, user=member)
        [item] = as_admin.get(URL).json()
        assert (item["username"], item["order"], item["order_id"]) == (member.username, latest.number, latest.id)
        assert item["email"] == member.email

    def test_a_guest_has_an_order_and_no_username(self, as_admin, make_code, make_order):
        order = order_with(make_order, make_code())
        [item] = as_admin.get(URL).json()
        assert (item["username"], item["order"], item["email"]) == (None, order.number, order.email)

    def test_newest_first(self, as_admin, make_code):
        first, second = make_code(), make_code()
        assert codes(as_admin.get(URL)) == [second.code, first.code]

    def test_filters(self, as_admin, make_code, make_order, member):
        a = make_code(percentage=10, max_uses=1, uses_left=0)
        b = make_code(percentage=20, max_uses=4, uses_left=3)
        c = make_code(percentage=20, max_uses=1)
        order_a = order_with(make_order, a, user=member)

        def find(**query):
            return set(codes(as_admin.get(URL, query)))

        assert find(status="used") == {a.code}
        assert find(status="unused") == {b.code, c.code}
        assert find(percentage=20) == {b.code, c.code}
        assert find(username=member.username[:3].upper()) == {a.code}
        assert find(order=order_a.number) == {a.code}
        assert find(order=str(order_a.id)) == {a.code}
        assert find(order="nope") == set()
        assert find(code=b.code.lower()) == {b.code}
        assert find(code=b.code[2:7].replace("-", "")) == {b.code}
        assert find(percentage=20, status="used") == set()


class TestValidate:
    def test_gives_the_percentage_without_using_the_code(self, api, make_code):
        code = make_code(percentage=15)
        response = api.post(VALIDATE_URL, {"code": f" {code.code.lower()} "}, format="json")
        assert response.status_code == 200
        assert response.json() == {"code": code.code, "percentage": 15}
        code.refresh_from_db()
        assert code.uses_left == 1

    def test_unknown_and_used_up_codes_get_the_same_answer(self, api, make_code):
        used = make_code(uses_left=0, max_uses=1)
        answers = [api.post(VALIDATE_URL, {"code": value}, format="json") for value in (used.code, "NOPE-NOPE")]
        assert [a.status_code for a in answers] == [400, 400]
        assert answers[0].json() == answers[1].json() == {"code": ["This code is not valid."]}

    def test_a_code_is_required(self, api):
        assert api.post(VALIDATE_URL, {}, format="json").status_code == 400

    def test_is_throttled(self, api, make_code):
        ScopedRateThrottle.THROTTLE_RATES = {**ScopedRateThrottle.THROTTLE_RATES, "discount_codes": "2/hour"}
        assert [api.post(VALIDATE_URL, {"code": "X"}, format="json").status_code for _ in range(3)] == [400, 400, 429]
