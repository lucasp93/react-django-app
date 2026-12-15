import re
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta
from smtplib import SMTPAuthenticationError
from threading import Barrier
from urllib.parse import parse_qs, urlsplit

import pytest
from django.contrib.auth.tokens import default_token_generator
from django.db import connection
from django.utils.http import urlsafe_base64_encode
from rest_framework.authtoken.models import Token
from rest_framework.test import APIClient

from apps.users.models import User
from apps.users.serializers import PasswordResetConfirmSerializer, PasswordResetSerializer

pytestmark = pytest.mark.django_db

REQUEST_URL = "/api/auth/password-reset/"
CONFIRM_URL = "/api/auth/password-reset/confirm/"
LOGIN_URL = "/api/auth/login/"
NEW_PASSWORD = "brand-new-passphrase-42"
INVALID_LINK = {"detail": "This link is not valid or has expired. Ask for a new one."}


@pytest.fixture
def user(make_user):
    return make_user(username="ann", email="ann@example.com")


@pytest.fixture
def ask(api):
    def post(email="ann@example.com", **options):
        return api.post(REQUEST_URL, {"email": email}, format="json", **options)

    return post


def secret_of(message):
    """The uid and the token of the link in an email."""
    link = re.search(r"https?://\S+", message.body)[0]
    return {key: values[0] for key, values in parse_qs(urlsplit(link).fragment).items()}


@pytest.fixture
def link(user, ask, mailoutbox):
    assert ask().status_code == 200
    return secret_of(mailoutbox[-1])


@pytest.fixture
def confirm(api):
    def post(link, password=NEW_PASSWORD):
        return api.post(CONFIRM_URL, {**link, "password": password}, format="json")

    return post


class TestSerializers:
    @pytest.mark.parametrize("data", [{}, {"email": ""}, {"email": "nope"}])
    def test_request_needs_an_email(self, data):
        serializer = PasswordResetSerializer(data=data)
        assert not serializer.is_valid()
        assert list(serializer.errors) == ["email"]

    @pytest.mark.parametrize("field", ["uid", "token", "password"])
    def test_confirm_needs_every_field(self, field):
        data = {"uid": "MQ", "token": "x", "password": NEW_PASSWORD}
        del data[field]
        serializer = PasswordResetConfirmSerializer(data=data)
        assert not serializer.is_valid()
        assert list(serializer.errors) == [field]

    @pytest.mark.parametrize("field, length", [("uid", 65), ("token", 129)])
    def test_confirm_limits_the_lengths(self, field, length):
        data = {"uid": "MQ", "token": "x", "password": NEW_PASSWORD, field: "x" * length}
        assert not PasswordResetConfirmSerializer(data=data).is_valid()

    def test_confirm_keeps_the_spaces_of_the_password(self):
        serializer = PasswordResetConfirmSerializer(data={"uid": "MQ", "token": "x", "password": "  spaced  "})
        assert serializer.is_valid()
        assert serializer.validated_data["password"] == "  spaced  "


class TestRequest:
    def test_emails_a_link(self, user, ask, mailoutbox):
        response = ask()
        assert response.status_code == 200
        assert response.json() == {
            "detail": "We sent you an email with a link to change your password. It works for 60 minutes."
        }
        [message] = mailoutbox
        assert message.to == ["ann@example.com"]
        assert message.subject == "Change your password"
        assert "https://studio.example.com/reset-password/confirm#" in message.body
        assert "for 60 minutes" in message.body
        assert set(secret_of(message)) == {"uid", "token"}

    def test_the_secret_is_only_in_the_email(self, user, ask, mailoutbox):
        response = ask()
        assert secret_of(mailoutbox[0])["token"] not in response.content.decode()

    def test_the_email_is_case_insensitive_and_goes_to_the_saved_address(self, user, ask, mailoutbox):
        assert ask("ANN@Example.com").status_code == 200
        assert mailoutbox[0].to == ["ann@example.com"]

    def test_a_forged_host_does_not_change_the_link(self, user, ask, mailoutbox, settings):
        settings.ALLOWED_HOSTS = ["*"]
        ask(HTTP_HOST="evil.example")
        assert "evil.example" not in mailoutbox[0].body

    def test_an_unknown_email_is_an_error(self, user, ask, mailoutbox):
        response = ask("ghost@example.com")
        assert response.status_code == 400
        assert response.json() == {"detail": "No account exists with this email."}
        assert mailoutbox == []

    def test_a_username_is_not_an_email(self, user, ask, mailoutbox):
        response = ask("ann")
        assert response.status_code == 400
        assert "email" in response.json()
        assert mailoutbox == []

    def test_a_disabled_account_gets_no_link(self, user, ask, mailoutbox):
        User.objects.filter(pk=user.pk).update(is_active=False)
        response = ask()
        assert response.status_code == 400
        assert response.json() == {"detail": "This account is disabled. Please contact us."}
        assert mailoutbox == []

    def test_works_with_a_stale_session(self, user, api, ask):
        api.credentials(HTTP_AUTHORIZATION="Token stale")
        assert ask().status_code == 200

    def test_works_while_locked_out(self, user, ask):
        User.objects.filter(pk=user.pk).update(is_lockout=True, login_attempts=5)
        assert ask().status_code == 200

    def test_changes_nothing_by_itself(self, user, as_admin, ask, client_for, password):
        session = client_for(user)
        ask()
        user.refresh_from_db()
        assert user.check_password(password)
        assert session.get("/api/users/me/").status_code == 200

    @pytest.mark.parametrize("error", [SMTPAuthenticationError(535, b"bad"), TimeoutError(), ConnectionRefusedError()])
    def test_reports_delivery_failures(self, user, ask, monkeypatch, caplog, error):
        def fail(*args, **kwargs):
            raise error

        monkeypatch.setattr("apps.users.password_reset.EmailMessage.send", fail)
        response = ask()
        assert response.status_code == 502
        assert response.json() == {"detail": "The email could not be sent. Please try again later."}
        assert "could not be sent" in caplog.text

    def test_only_accepts_post(self, api):
        assert api.get(REQUEST_URL).status_code == 405


class TestLimits:
    def test_ten_requests_an_hour_from_an_address(self, ask):
        statuses = [ask(f"ghost{number}@example.com").status_code for number in range(11)]
        assert statuses == [400] * 10 + [429]

    def test_a_forged_header_does_not_help(self, ask):
        statuses = [ask("g@example.com", HTTP_X_FORWARDED_FOR=f"1.1.1.{number}").status_code for number in range(11)]
        assert statuses[-1] == 429

    def test_five_emails_an_hour_to_an_account(self, user, ask, mailoutbox):
        emails = ["ann@example.com", "ANN@example.com"] * 3
        statuses = [ask(email, REMOTE_ADDR=f"10.0.0.{number}").status_code for number, email in enumerate(emails)]
        assert statuses == [200] * 5 + [429]
        assert len(mailoutbox) == 5

    def test_other_accounts_are_not_limited(self, user, make_user, ask):
        other = make_user()
        for _ in range(5):
            ask()
        assert ask(other.email).status_code == 200

    def test_says_how_long_to_wait(self, user, ask):
        for _ in range(5):
            ask()
        response = ask()
        assert response.json() == {"detail": "Too many requests. Try again in 60 minutes."}
        assert int(response["Retry-After"]) > 3500


class TestConfirm:
    def test_changes_the_password(self, user, link, confirm, password):
        response = confirm(link)
        assert response.status_code == 204
        user.refresh_from_db()
        assert user.check_password(NEW_PASSWORD)
        assert not user.check_password(password)

    def test_can_log_in_with_the_new_one(self, api, user, link, confirm):
        confirm(link)
        response = api.post(LOGIN_URL, {"identifier": user.email, "password": NEW_PASSWORD}, format="json")
        assert response.status_code == 200

    def test_closes_the_sessions_of_that_user_only(self, user, link, confirm, client_for, make_user):
        session, other = client_for(user), client_for(make_user())
        confirm(link)
        assert session.get("/api/users/me/").status_code == 401
        assert other.get("/api/users/me/").status_code == 200

    def test_closes_the_django_admin_session(self, client, make_user, ask, confirm, mailoutbox):
        admin = make_user("admin")
        client.force_login(admin)
        assert client.get("/admin/").status_code == 200
        ask(admin.email)
        confirm(secret_of(mailoutbox[0]))
        assert client.get("/admin/").status_code == 302

    def test_ends_a_lockout(self, api, user, link, confirm):
        for _ in range(5):
            api.post(LOGIN_URL, {"identifier": "ann", "password": "wrong"}, format="json")
        confirm(link)
        user.refresh_from_db()
        assert (user.login_attempts, user.is_lockout, user.lockout_until) == (0, False, None)
        response = api.post(LOGIN_URL, {"identifier": "ann", "password": NEW_PASSWORD}, format="json")
        assert response.status_code == 200

    def test_works_with_a_stale_session(self, api, link, confirm):
        api.credentials(HTTP_AUTHORIZATION="Token stale")
        assert confirm(link).status_code == 204

    def test_works_only_once(self, user, link, confirm):
        confirm(link)
        response = confirm(link, "another-passphrase-99")
        assert response.status_code == 400
        assert response.json() == INVALID_LINK
        user.refresh_from_db()
        assert user.check_password(NEW_PASSWORD)

    def test_using_one_link_cancels_the_others(self, user, link, ask, confirm, mailoutbox):
        ask()
        assert confirm(secret_of(mailoutbox[-1])).status_code == 204
        assert confirm(link, "another-passphrase-99").json() == INVALID_LINK

    @pytest.mark.parametrize("seconds, status", [(3590, 204), (3601, 400)])
    def test_works_for_an_hour(self, link, confirm, monkeypatch, seconds, status):
        later = datetime.now() + timedelta(seconds=seconds)
        monkeypatch.setattr(default_token_generator, "_now", lambda: later)
        assert confirm(link).status_code == status

    @pytest.mark.parametrize(
        "changes",
        [{"email": "new@example.com"}, {"is_active": False}, {"last_login": datetime(2030, 1, 1).astimezone()}],
    )
    def test_stops_working_when_the_account_changes(self, user, link, confirm, changes):
        User.objects.filter(pk=user.pk).update(**changes)
        assert confirm(link).json() == INVALID_LINK

    def test_cannot_be_used_for_another_account(self, user, make_user, link, confirm, password):
        victim = make_user()
        response = confirm({**link, "uid": urlsafe_base64_encode(str(victim.pk).encode())})
        assert response.json() == INVALID_LINK
        victim.refresh_from_db()
        assert victim.check_password(password)

    @pytest.mark.parametrize(
        "uid",
        ["!!!", "x", "é", "_w", urlsafe_base64_encode(b"abc"), urlsafe_base64_encode(b"9" * 30),
         urlsafe_base64_encode(b"-1"), urlsafe_base64_encode(b"999999")],
    )
    def test_a_damaged_uid_is_an_invalid_link(self, link, confirm, uid):
        assert confirm({**link, "uid": uid}).json() == INVALID_LINK

    @pytest.mark.parametrize("token", ["x", "a-b", "é-é", "zzzzzzzzzzzzz-abc", "-"])
    def test_a_damaged_token_is_an_invalid_link(self, link, confirm, token):
        assert confirm({**link, "token": token}).json() == INVALID_LINK

    @pytest.mark.parametrize("weak", ["Xq7#", "password123", "73915028461", "ann@example.com"])
    def test_a_weak_password_is_refused_and_the_link_still_works(self, link, confirm, weak):
        response = confirm(link, weak)
        assert response.status_code == 400
        assert list(response.json()) == ["password"]
        assert confirm(link).status_code == 204

    def test_an_invalid_link_does_not_run_the_password_checks(self, confirm):
        assert confirm({"uid": "MQ", "token": "x"}, "1").json() == INVALID_LINK

    def test_only_accepts_post(self, api):
        assert api.get(CONFIRM_URL).status_code == 405


def test_a_login_in_progress_with_the_old_password_gets_no_session(api, user, password, monkeypatch):
    from django.contrib.auth import authenticate

    def authenticate_then_reset(**credentials):
        account = authenticate(**credentials)
        changed = User.objects.get(pk=account.pk)
        changed.set_password(NEW_PASSWORD)
        changed.save(update_fields=["password"])
        return account

    monkeypatch.setattr("apps.users.serializers.authenticate", authenticate_then_reset)
    response = api.post(LOGIN_URL, {"identifier": "ann", "password": password}, format="json")
    assert response.status_code == 400
    assert "password has changed" in response.json()["detail"]
    assert not Token.objects.exists()


@pytest.mark.django_db(transaction=True)
def test_one_link_cannot_be_used_twice_at_the_same_time(link):
    requests = 6
    start = Barrier(requests, timeout=20)

    def use(number):
        try:
            client = APIClient()
            start.wait()
            data = {**link, "password": f"{NEW_PASSWORD}-{number}"}
            return client.post(CONFIRM_URL, data, format="json").status_code
        finally:
            connection.close()

    with ThreadPoolExecutor(requests) as pool:
        assert sorted(pool.map(use, range(requests))) == [204] + [400] * (requests - 1)
