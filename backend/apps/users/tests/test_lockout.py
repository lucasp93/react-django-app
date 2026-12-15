from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from threading import Barrier
from time import sleep
from unittest.mock import Mock

import pytest
from asgiref.sync import async_to_sync
from django.contrib.auth import aauthenticate, authenticate
from django.contrib.auth.hashers import check_password
from django.db import connection
from django.utils import timezone

from apps.users.backends import LockoutBackend
from apps.users.models import User
from apps.users.serializers import UserSerializer

pytestmark = pytest.mark.django_db

LOGIN_URL = "/api/auth/login/"
ADMIN_LOGIN_URL = "/admin/login/"


@pytest.fixture
def user(make_user):
    return make_user(username="ann", email="ann@example.com")


@pytest.fixture
def login(api):
    def post(identifier="ann", secret="wrong", **options):
        return api.post(LOGIN_URL, {"identifier": identifier, "password": secret}, format="json", **options)

    return post


def fail(login, times, identifier="ann"):
    return [login(identifier).status_code for _ in range(times)]


def let_time_pass(duration):
    for locked in User.objects.filter(lockout_until__isnull=False):
        User.objects.filter(pk=locked.pk).update(lockout_until=locked.lockout_until - duration)


def fields(user):
    user.refresh_from_db()
    return user.login_attempts, user.is_lockout, user.lockout_until


CLEAR = (0, False, None)


class TestLimit:
    def test_is_five_attempts_and_fifteen_minutes(self, settings):
        assert settings.AUTH_MAX_FAILED_LOGINS == 5
        assert settings.AUTH_LOCKOUT == timedelta(minutes=15)

    def test_four_mistakes_do_not_lock(self, user, login, password):
        assert fail(login, 4) == [400] * 4
        assert login(secret=password).status_code == 200

    def test_the_fifth_mistake_locks(self, user, login):
        assert fail(login, 5) == [400] * 4 + [429]

    def test_the_right_password_waits_too(self, user, login, password):
        fail(login, 5)
        response = login(secret=password)
        assert response.status_code == 429
        assert "token" not in response.json()

    def test_the_password_is_not_checked_while_locked(self, user, login, monkeypatch):
        fail(login, 5)
        checked = Mock(side_effect=check_password)
        monkeypatch.setattr(User, "check_password", checked)
        login()
        checked.assert_not_called()

    def test_says_how_long_to_wait(self, user, login):
        fail(login, 4)
        response = login()
        assert response.json() == {"detail": "Too many failed attempts. Try again in 15 minutes."}
        assert 890 <= int(response["Retry-After"]) <= 900

    @pytest.mark.parametrize(
        "passed, message",
        [
            (timedelta(minutes=5, seconds=30), "10 minutes."),
            (timedelta(minutes=13, seconds=30), "2 minutes."),
            (timedelta(minutes=14, seconds=30), "1 minute."),
        ],
    )
    def test_the_wait_counts_down(self, user, login, passed, message):
        fail(login, 5)
        let_time_pass(passed)
        assert login().json()["detail"].endswith(message)

    def test_is_still_locked_just_before_the_end(self, user, login, password):
        fail(login, 5)
        let_time_pass(timedelta(minutes=14, seconds=50))
        assert login(secret=password).status_code == 429

    def test_opens_after_fifteen_minutes(self, user, login, password):
        fail(login, 5)
        let_time_pass(timedelta(minutes=15, seconds=1))
        assert login(secret=password).status_code == 200

    def test_gives_five_new_attempts_afterwards(self, user, login):
        fail(login, 5)
        let_time_pass(timedelta(minutes=15, seconds=1))
        assert fail(login, 5) == [400] * 4 + [429]

    def test_trying_while_locked_does_not_extend_it(self, user, login, password):
        fail(login, 5)
        let_time_pass(timedelta(minutes=14))
        fail(login, 10)
        let_time_pass(timedelta(minutes=1, seconds=1))
        assert login(secret=password).status_code == 200

    def test_a_successful_login_starts_the_count_again(self, user, login, password):
        fail(login, 4)
        assert login(secret=password).status_code == 200
        assert fail(login, 4) == [400] * 4

    def test_the_fifth_attempt_can_be_the_right_one(self, user, login, password):
        fail(login, 4)
        assert login(secret=password).status_code == 200
        assert fields(user) == CLEAR

    def test_an_empty_form_is_not_an_attempt(self, user, login):
        for _ in range(6):
            assert login(secret="").status_code == 400
        assert fields(user) == CLEAR


class TestCannotBeAvoided:
    def test_username_and_email_share_the_count(self, user, login):
        names = ["ann", "ann@example.com", "ANN@example.com", " ann ", "Ann@Example.com"]
        assert [login(name).status_code for name in names] == [400] * 4 + [429]

    def test_another_address_does_not_help(self, user, login):
        statuses = [login(REMOTE_ADDR=f"10.0.0.{number}").status_code for number in range(5)]
        assert statuses[-1] == 429

    def test_stale_credentials_do_not_help(self, user, api, login):
        fail(login, 5)
        api.credentials(HTTP_AUTHORIZATION="Token stale")
        assert login().status_code == 429

    def test_renaming_the_account_does_not_help(self, user, login):
        fail(login, 5)
        User.objects.filter(pk=user.pk).update(username="annie")
        assert login("annie").status_code == 429

    def test_the_async_login_is_protected_too(self, monkeypatch):
        protected = Mock(return_value=None)
        monkeypatch.setattr(LockoutBackend, "authenticate", protected)
        assert async_to_sync(aauthenticate)(username="ann", password="wrong") is None
        protected.assert_called_once()

    def test_authenticate_is_protected(self, user, password):
        for _ in range(5):
            assert authenticate(username="ann", password="wrong") is None
        assert authenticate(username="ann", password=password) is None

    def test_authenticate_without_credentials_is_not_an_attempt(self, user):
        assert authenticate(username=None, password=None) is None
        assert fields(user) == CLEAR

    def test_an_admin_edit_made_meanwhile_does_not_unlock(self, user, login):
        stale = User.objects.get(pk=user.pk)
        fail(login, 5)
        serializer = UserSerializer(stale, data={"phone": "555"}, partial=True)
        assert serializer.is_valid(), serializer.errors
        serializer.save()
        attempts, locked, until = fields(user)
        assert (attempts, locked, user.phone) == (5, True, "555")
        assert until is not None


@pytest.mark.django_db(transaction=True)
def test_simultaneous_guesses_get_no_more_than_five_checks(user, monkeypatch):
    requests = 20
    start = Barrier(requests, timeout=20)
    checked = []
    original = User.check_password

    def counted(self, raw_password):
        checked.append(raw_password)
        sleep(0.02)  # As slow as a real hash, to make them overlap.
        return original(self, raw_password)

    monkeypatch.setattr(User, "check_password", counted)

    def guess(number):
        try:
            start.wait()
            return authenticate(username="ann", password=f"guess {number}")
        finally:
            connection.close()

    with ThreadPoolExecutor(requests) as pool:
        assert list(pool.map(guess, range(requests))) == [None] * requests
    assert len(checked) == 5
    assert fields(user)[:2] == (5, True)


class TestUserFields:
    def test_start_clear(self, user):
        assert fields(user) == CLEAR

    def test_count_each_mistake(self, user, login):
        for number in range(1, 5):
            login()
            assert fields(user) == (number, False, None)

    def test_the_fifth_mistake_sets_the_lockout(self, user, login):
        fail(login, 5)
        attempts, locked, until = fields(user)
        assert (attempts, locked) == (5, True)
        assert timedelta(minutes=14, seconds=50) < until - timezone.now() <= timedelta(minutes=15)

    def test_are_cleared_by_a_successful_login(self, user, login, password):
        fail(login, 3)
        login(secret=password)
        assert fields(user) == CLEAR

    def test_are_cleared_when_the_time_is_over(self, user, login, password):
        fail(login, 5)
        let_time_pass(timedelta(minutes=15, seconds=1))
        login()
        assert fields(user) == (1, False, None)

    def test_are_cleared_by_the_login_of_anyone(self, user, make_user, login, password):
        other = make_user()
        fail(login, 5)
        let_time_pass(timedelta(minutes=15, seconds=1))
        login(other.username, password)
        assert fields(user) == CLEAR

    def test_a_lockout_without_a_time_is_released(self, user, login, password):
        User.objects.filter(pk=user.pk).update(is_lockout=True)
        assert login(secret=password).status_code == 200
        assert fields(user) == CLEAR

    def test_a_lower_limit_still_locks_who_was_over_it(self, user, login, settings):
        fail(login, 4)
        settings.AUTH_MAX_FAILED_LOGINS = 3
        assert login().status_code == 429

    def test_do_not_count_as_an_edit_of_the_user(self, user, login):
        before = user.updated_at
        fail(login, 5)
        user.refresh_from_db()
        assert user.updated_at == before

    def test_are_not_in_the_api(self, user, as_admin):
        body = as_admin.get(f"/api/users/{user.pk}/").json()
        assert not {"login_attempts", "is_lockout", "lockout_until"} & set(body)

    def test_cannot_be_set_by_registering(self, api):
        data = {"username": "new", "email": "new@example.com", "password": "c0rrect-horse-battery"}
        api.post("/api/auth/register/", {**data, "login_attempts": -100, "is_lockout": True}, format="json")
        assert fields(User.objects.get(username="new")) == CLEAR

    def test_the_database_has_the_defaults(self):
        with connection.cursor() as cursor:
            cursor.execute(
                "SELECT column_name, column_default FROM information_schema.columns "
                "WHERE table_name = 'users' AND column_name IN ('login_attempts', 'is_lockout')"
            )
            assert dict(cursor.fetchall()) == {"login_attempts": "0", "is_lockout": "false"}


class TestUnknownAccount:
    @pytest.mark.parametrize(
        "identifier, kind",
        [("ghost@example.com", "email"), ("ann@example.co", "email"), ("ghost", "username"), ("ANN", "username")],
    )
    def test_says_that_it_does_not_exist(self, user, login, identifier, kind):
        response = login(identifier)
        assert response.status_code == 400
        assert response.json() == {"non_field_errors": [f"No account exists with this {kind}."]}

    def test_is_never_locked(self, user, login):
        assert fail(login, 8, "ghost@example.com") == [400] * 8
        assert fields(user) == CLEAR

    def test_a_wrong_password_says_so(self, user, login):
        assert login("ann@example.com").json() == {"non_field_errors": ["Incorrect password."]}

    def test_a_disabled_account_is_not_told_the_password_is_wrong(self, make_user, login, password):
        make_user(username="gone", is_active=False)
        assert login("gone", password).json() == {"non_field_errors": ["Invalid username/email or password."]}

    def test_the_admin_site_login_handles_it(self, client, db):
        response = client.post(ADMIN_LOGIN_URL, {"username": "ghost", "password": "x"})
        assert response.status_code == 200
        assert "Too many failed attempts" not in response.content.decode()


class TestOnlyAffectsThatAccount:
    def test_other_accounts_can_log_in(self, user, make_user, login, password):
        other = make_user()
        fail(login, 5)
        assert login(other.username, password).status_code == 200

    def test_open_sessions_stay_open(self, user, client_for, login):
        session = client_for(user)
        fail(login, 5)
        assert session.get("/api/users/me/").status_code == 200

    def test_a_locked_email_owner_does_not_block_that_username(self, make_user, login, password):
        make_user(username="victim", email="name@example.com", password="something-else-123")
        make_user(username="name@example.com", email="other@example.com")
        fail(login, 5, "victim")
        assert login("name@example.com", password).status_code == 200

    def test_an_identifier_of_two_accounts_locks_when_both_are(self, make_user, login):
        make_user(username="victim", email="name@example.com")
        make_user(username="name@example.com", email="other@example.com")
        fail(login, 5, "victim")
        assert fail(login, 5, "name@example.com") == [400] * 4 + [429]


class TestAdminUnlocks:
    def test_setting_a_password_unlocks(self, user, as_admin, login):
        fail(login, 5)
        data = {"password": "an0ther-long-secret"}
        assert as_admin.patch(f"/api/users/{user.pk}/", data, format="json").status_code == 200
        assert login(secret="an0ther-long-secret").status_code == 200

    def test_other_changes_do_not_unlock(self, user, as_admin, login):
        fail(login, 5)
        as_admin.patch(f"/api/users/{user.pk}/", {"phone": "555"}, format="json")
        assert login().status_code == 429


class TestDjangoAdminSite:
    @pytest.fixture
    def admin_login(self, client, admin):
        def post(secret="wrong"):
            return client.post(ADMIN_LOGIN_URL, {"username": admin.username, "password": secret, "next": "/admin/"})

        return post

    def test_logs_in(self, admin_login, password):
        assert admin_login(password).status_code == 302

    def test_locks_too(self, admin_login, password):
        for _ in range(4):
            assert "Too many failed attempts" not in admin_login().content.decode()
        assert "Too many failed attempts. Try again in 15 minutes." in admin_login().content.decode()
        response = admin_login(password)
        assert response.status_code == 200
        assert not response.wsgi_request.user.is_authenticated

    def test_shares_the_count_with_the_api(self, admin, admin_login, login):
        for _ in range(3):
            admin_login()
        assert fail(login, 2, admin.email) == [400, 429]

    def test_an_api_lock_closes_the_admin_site(self, admin, admin_login, login, password):
        fail(login, 5, admin.username)
        assert "Too many failed attempts" in admin_login(password).content.decode()
