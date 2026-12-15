from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from threading import Barrier

import pytest
from django.contrib.sessions.models import Session
from django.db import connection
from django.utils import timezone
from rest_framework.authtoken.models import Token
from rest_framework.test import APIClient

from apps.users.models import User

pytestmark = pytest.mark.django_db

USERS_URL = "/api/users/"
ME_URL = f"{USERS_URL}me/"
REGISTER_URL = "/api/auth/register/"
LOGIN_URL = "/api/auth/login/"
LOGOUT_URL = "/api/auth/logout/"


def detail(user):
    return f"{USERS_URL}{user.pk}/"


class TestRegister:
    @pytest.fixture
    def data(self, password):
        return {"username": "newbie", "email": "newbie@example.com", "password": password}

    def test_creates_an_account(self, api, data, password):
        response = api.post(REGISTER_URL, data, format="json")
        assert response.status_code == 201
        assert set(response.json()) == {"id", "username", "email"}
        assert User.objects.get(username="newbie").check_password(password)

    def test_does_not_log_in(self, api, data):
        assert "token" not in api.post(REGISTER_URL, data, format="json").json()
        assert not Token.objects.exists()

    def test_cannot_become_admin(self, api, data):
        api.post(REGISTER_URL, {**data, "role": "admin", "is_staff": True, "is_superuser": True}, format="json")
        user = User.objects.get(username="newbie")
        assert user.role == "user"
        assert not user.is_staff
        assert not user.is_superuser

    @pytest.mark.parametrize("field, value", [("email", "MEMBER@example.com"), ("password", "12345")])
    def test_invalid_is_400(self, api, data, make_user, field, value):
        make_user(email="member@example.com")
        response = api.post(REGISTER_URL, {**data, field: value}, format="json")
        assert response.status_code == 400
        assert field in response.json()
        assert not User.objects.filter(username="newbie").exists()

    def test_works_with_a_stale_token(self, api, data):
        api.credentials(HTTP_AUTHORIZATION="Token stale")
        assert api.post(REGISTER_URL, data, format="json").status_code == 201

    def test_only_accepts_post(self, api):
        assert api.get(REGISTER_URL).status_code == 405


class TestLogin:
    @pytest.mark.parametrize("identifier", ["ann", "ann@example.com", "ANN@example.com"])
    def test_returns_a_token_and_the_user(self, api, make_user, password, identifier):
        user = make_user(username="ann", email="ann@example.com")
        response = api.post(LOGIN_URL, {"identifier": identifier, "password": password}, format="json")
        assert response.status_code == 200
        body = response.json()
        assert body["token"] == Token.objects.get(user=user).key
        assert body["user"]["id"] == user.pk
        assert body["user"]["role"] == "user"
        assert "password" not in body["user"]

    def test_replaces_the_previous_token(self, api, member, editor, password):
        old = Token.objects.create(user=member)
        other = Token.objects.create(user=editor)
        response = api.post(LOGIN_URL, {"identifier": member.username, "password": password}, format="json")
        assert response.json()["token"] != old.key
        assert not Token.objects.filter(key=old.key).exists()
        assert Token.objects.filter(key=other.key).exists()

    def test_records_the_login(self, api, member, password):
        before = timezone.now()
        api.post(LOGIN_URL, {"identifier": member.username, "password": password}, format="json")
        member.refresh_from_db()
        assert member.last_login >= before

    def test_tells_which_credential_is_wrong(self, api, member, password):
        wrong_password = api.post(LOGIN_URL, {"identifier": member.email, "password": "nope"}, format="json")
        unknown_email = api.post(LOGIN_URL, {"identifier": "ghost@example.com", "password": password}, format="json")
        assert wrong_password.status_code == unknown_email.status_code == 400
        assert wrong_password.json() == {"non_field_errors": ["Incorrect password."]}
        assert unknown_email.json() == {"non_field_errors": ["No account exists with this email."]}
        assert not Token.objects.exists()

    def test_rejects_an_inactive_user(self, api, make_user, password):
        user = make_user(is_active=False)
        response = api.post(LOGIN_URL, {"identifier": user.username, "password": password}, format="json")
        assert response.status_code == 400

    def test_works_with_a_stale_token(self, api, member, password):
        api.credentials(HTTP_AUTHORIZATION="Token stale")
        response = api.post(LOGIN_URL, {"identifier": member.username, "password": password}, format="json")
        assert response.status_code == 200

    def test_the_token_opens_a_session(self, api, member, password):
        login = api.post(LOGIN_URL, {"identifier": member.username, "password": password}, format="json")
        token = login.json()["token"]
        api.credentials(HTTP_AUTHORIZATION=f"Token {token}")
        assert api.get(ME_URL).json()["username"] == member.username


@pytest.mark.django_db(transaction=True)
def test_simultaneous_logins_do_not_crash(member, password):
    requests = 5
    start = Barrier(requests, timeout=20)

    def log_in(_):
        try:
            client = APIClient(raise_request_exception=False)
            start.wait()
            data = {"identifier": member.username, "password": password}
            return client.post(LOGIN_URL, data, format="json").status_code
        finally:
            connection.close()

    for _ in range(5):
        with ThreadPoolExecutor(requests) as pool:
            statuses = list(pool.map(log_in, range(requests)))
        assert statuses == [200] * requests
        assert Token.objects.filter(user=member).count() == 1


class TestLogout:
    def test_ends_the_session(self, as_member):
        assert as_member.post(LOGOUT_URL).status_code == 204
        assert as_member.get(ME_URL).status_code == 401
        assert not Token.objects.exists()

    def test_keeps_other_sessions(self, as_member, as_editor):
        as_member.post(LOGOUT_URL)
        assert as_editor.get(ME_URL).status_code == 200

    def test_requires_login(self, api):
        assert api.post(LOGOUT_URL).status_code == 401

    def test_only_accepts_post(self, as_member):
        assert as_member.get(LOGOUT_URL).status_code == 405


class TestMe:
    @pytest.mark.parametrize("role", ["user", "editor", "admin"])
    def test_returns_the_current_user(self, make_user, client_for, role):
        user = make_user(role)
        response = client_for(user).get(ME_URL)
        assert response.status_code == 200
        assert (response.json()["id"], response.json()["role"]) == (user.pk, role)
        assert "password" not in response.json()

    def test_requires_login(self, api):
        assert api.get(ME_URL).status_code == 401

    def test_rejects_an_expired_token(self, as_member):
        Token.objects.update(created=timezone.now() - timedelta(days=8))
        assert as_member.get(ME_URL).status_code == 401

    def test_is_read_only(self, as_member, member):
        assert as_member.patch(ME_URL, {"role": "admin"}, format="json").status_code in (403, 405)
        member.refresh_from_db()
        assert member.role == "user"


class TestSession:
    def test_closes_after_thirty_minutes_without_activity(self, as_member):
        Token.objects.update(created=timezone.now() - timedelta(minutes=31))
        response = as_member.get(ME_URL)
        assert response.status_code == 401
        assert "inactivity" in response.json()["detail"]
        assert as_member.get(ME_URL).status_code == 401

    def test_any_request_with_the_token_counts_as_activity(self, as_member):
        Token.objects.update(created=timezone.now() - timedelta(minutes=29))
        assert as_member.get("/api/albums/").status_code == 200
        assert timezone.now() - Token.objects.get().created < timedelta(seconds=5)

    def test_logging_in_again_starts_a_new_session(self, api, member, password):
        User.objects.filter(pk=member.pk).update(last_login=timezone.now() - timedelta(days=30))
        token = api.post(LOGIN_URL, {"identifier": member.username, "password": password}, format="json").json()
        api.credentials(HTTP_AUTHORIZATION=f"Token {token['token']}")
        assert api.get(ME_URL).status_code == 200

    def test_logout_works_after_some_idle_minutes(self, as_member):
        Token.objects.update(created=timezone.now() - timedelta(minutes=5))
        assert as_member.post(LOGOUT_URL).status_code == 204
        assert not Token.objects.exists()

    def test_django_admin_site_has_the_same_limit(self, client, admin, settings):
        client.force_login(admin)
        assert client.get("/admin/").cookies["sessionid"]["max-age"] == 30 * 60
        assert settings.SESSION_SAVE_EVERY_REQUEST

    def test_django_admin_site_rejects_an_idle_session(self, client, admin):
        client.force_login(admin)
        assert client.get("/admin/").status_code == 200
        Session.objects.update(expire_date=timezone.now() - timedelta(seconds=1))
        assert client.get("/admin/").status_code == 302


class TestPermissions:
    @pytest.mark.parametrize("client, status", [("api", 401), ("as_member", 403), ("as_editor", 403)])
    @pytest.mark.parametrize(
        "method, on_detail",
        [("get", False), ("post", False), ("get", True), ("put", True), ("patch", True), ("delete", True)],
    )
    def test_only_admins_manage_users(self, request, make_user, client, status, method, on_detail):
        target = make_user()
        user_client = request.getfixturevalue(client)
        existing = User.objects.count()
        url = detail(target) if on_detail else USERS_URL
        data = None if method == "get" else {"role": "admin"}
        assert getattr(user_client, method)(url, data, format="json").status_code == status
        target.refresh_from_db()
        assert target.role == "user"
        assert User.objects.count() == existing

    def test_cannot_promote_oneself(self, as_member, member):
        assert as_member.patch(detail(member), {"role": "admin"}, format="json").status_code == 403
        member.refresh_from_db()
        assert member.role == "user"


class TestUserList:
    @pytest.fixture
    def users(self, make_user, admin):
        now = timezone.now()
        return {
            "admin": admin,
            "zoe": make_user(username="zoe", email="zoe@studio.org", date_joined=now - timedelta(days=2)),
            "bob": make_user("editor", username="bob", email="bob@mail.net", date_joined=now - timedelta(days=1)),
        }

    def usernames(self, client, **params):
        response = client.get(USERS_URL, params)
        assert response.status_code == 200
        return [item["username"] for item in response.json()]

    def test_oldest_id_first_without_passwords(self, as_admin, users):
        body = as_admin.get(USERS_URL).json()
        assert [item["id"] for item in body] == sorted(user.pk for user in users.values())
        assert all("password" not in item for item in body)

    @pytest.mark.parametrize(
        "params, expected",
        [
            ({"username": "zoe"}, ["zoe"]),
            ({"username": "zo"}, []),
            ({"email": "bob@mail.net"}, ["bob"]),
            ({"role": "editor"}, ["bob"]),
            ({"search": "ZO"}, ["zoe"]),
            ({"search": "mail.net"}, ["bob"]),
        ],
    )
    def test_filters_and_search(self, as_admin, users, params, expected):
        assert self.usernames(as_admin, **params) == expected

    @pytest.mark.parametrize(
        "ordering, expected",
        [
            ("username", ["admin", "bob", "zoe"]),
            ("-username", ["zoe", "bob", "admin"]),
            ("date_joined", ["zoe", "bob", "admin"]),
            ("-date_joined", ["admin", "bob", "zoe"]),
        ],
    )
    def test_ordering(self, as_admin, users, ordering, expected):
        assert self.usernames(as_admin, ordering=ordering) == [users[key].username for key in expected]

    def test_invalid_role_filter_is_400(self, as_admin):
        assert as_admin.get(USERS_URL, {"role": "owner"}).status_code == 400


class TestUserManagement:
    def test_retrieve(self, as_admin, member):
        response = as_admin.get(detail(member))
        assert response.status_code == 200
        assert response.json()["username"] == member.username
        assert "password" not in response.json()

    def test_create(self, as_admin, password):
        data = {"username": "x", "email": "x@example.com", "role": "editor", "password": password}
        response = as_admin.post(USERS_URL, data, format="json")
        assert response.status_code == 201
        assert "password" not in response.json()
        user = User.objects.get(username="x")
        assert user.role == "editor"
        assert user.check_password(password)

    def test_create_requires_a_password(self, as_admin):
        data = {"username": "x", "email": "x@example.com", "role": "user"}
        response = as_admin.post(USERS_URL, data, format="json")
        assert response.status_code == 400
        assert "password" in response.json()

    def test_edit_without_password_keeps_it_and_the_session(self, as_admin, as_member, member, password):
        data = {"username": member.username, "email": member.email, "role": "editor"}
        assert as_admin.put(detail(member), data, format="json").status_code == 200
        member.refresh_from_db()
        assert member.role == "editor"
        assert member.check_password(password)
        assert as_member.get(ME_URL).status_code == 200
        assert as_admin.get(ME_URL).status_code == 200

    def test_password_change_ends_the_session(self, as_admin, as_member, member):
        data = {"password": "an0ther-long-secret"}
        assert as_admin.patch(detail(member), data, format="json").status_code == 200
        member.refresh_from_db()
        assert member.check_password("an0ther-long-secret")
        assert as_member.get(ME_URL).status_code == 401

    def test_demoted_admin_loses_access_immediately(self, as_admin, make_user, client_for):
        other = make_user("admin")
        other_client = client_for(other)
        as_admin.patch(detail(other), {"role": "user"}, format="json")
        assert other_client.get(USERS_URL).status_code == 403

    def test_delete(self, as_admin, as_member, member):
        assert as_admin.delete(detail(member)).status_code == 204
        assert not User.objects.filter(pk=member.pk).exists()
        assert as_member.get(ME_URL).status_code == 401

    @pytest.mark.parametrize("method", ["get", "put", "patch", "delete"])
    def test_unknown_is_404(self, as_admin, method):
        assert getattr(as_admin, method)(f"{USERS_URL}999999/").status_code == 404
