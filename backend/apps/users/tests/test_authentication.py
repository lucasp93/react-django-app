from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework.authtoken.models import Token
from rest_framework.exceptions import AuthenticationFailed

from apps.users.authentication import ExpiringTokenAuthentication
from apps.users.models import User

pytestmark = pytest.mark.django_db


@pytest.fixture
def token(member):
    return Token.objects.create(user=member)


def set_idle(token, duration):
    """Moves the last activity of the session back."""
    Token.objects.filter(pk=token.pk).update(created=timezone.now() - duration)


def set_started(token, duration):
    """Moves the login that started the session back."""
    User.objects.filter(pk=token.user.pk).update(last_login=timezone.now() - duration)


def idle_for(token):
    return timezone.now() - Token.objects.get(pk=token.pk).created


def authenticate(key):
    return ExpiringTokenAuthentication().authenticate_credentials(key)


def test_accepts_a_new_token(token, member):
    assert authenticate(token.key) == (member, token)


class TestInactivity:
    def test_the_limit_is_thirty_minutes(self, settings):
        assert settings.AUTH_IDLE_TIMEOUT == timedelta(minutes=30)

    @pytest.mark.parametrize("minutes", [1, 15, 29, 29.9])
    def test_stays_open_within_the_limit(self, token, member, minutes):
        set_idle(token, timedelta(minutes=minutes))
        assert authenticate(token.key)[0] == member

    @pytest.mark.parametrize(
        "duration", [timedelta(minutes=30, seconds=1), timedelta(hours=5), timedelta(days=3)]
    )
    def test_closes_and_deletes_after_the_limit(self, token, duration):
        set_idle(token, duration)
        with pytest.raises(AuthenticationFailed, match="inactivity"):
            authenticate(token.key)
        assert not Token.objects.exists()

    def test_activity_restarts_the_count(self, token):
        set_idle(token, timedelta(minutes=29))
        authenticate(token.key)
        assert idle_for(token) < timedelta(seconds=5)

    def test_regular_activity_keeps_it_open_past_the_limit(self, token):
        for _ in range(4):  # 80 minutes in total.
            set_idle(token, timedelta(minutes=20))
            authenticate(token.key)
        assert Token.objects.filter(pk=token.pk).exists()

    def test_does_not_write_on_every_request(self, token, django_assert_num_queries):
        with django_assert_num_queries(1):
            authenticate(token.key)

    def test_does_not_bring_back_a_token_deleted_meanwhile(self, token, monkeypatch):
        set_idle(token, timedelta(minutes=5))
        now = timezone.now()

        def logout_meanwhile():
            Token.objects.filter(pk=token.pk).delete()
            return now

        monkeypatch.setattr("apps.users.authentication.timezone.now", logout_meanwhile)
        authenticate(token.key)
        assert not Token.objects.exists()


class TestMaximumDuration:
    def test_is_seven_days(self, settings):
        assert settings.AUTH_TOKEN_TTL == timedelta(days=7)

    def test_accepts_a_session_just_before_it(self, token, member, settings):
        set_started(token, settings.AUTH_TOKEN_TTL - timedelta(minutes=1))
        assert authenticate(token.key)[0] == member

    def test_activity_cannot_extend_it(self, token, settings):
        set_idle(token, timedelta(seconds=1))
        set_started(token, settings.AUTH_TOKEN_TTL + timedelta(seconds=1))
        with pytest.raises(AuthenticationFailed, match="Token has expired"):
            authenticate(token.key)
        assert not Token.objects.exists()

    def test_applies_to_a_token_made_without_a_login(self, token, member):
        User.objects.filter(pk=member.pk).update(last_login=None, date_joined=timezone.now() - timedelta(days=8))
        with pytest.raises(AuthenticationFailed, match="Token has expired"):
            authenticate(token.key)


def test_rejects_an_unknown_token():
    with pytest.raises(AuthenticationFailed):
        authenticate("unknown")


def test_rejects_the_token_of_an_inactive_user(token, member):
    member.is_active = False
    member.save()
    with pytest.raises(AuthenticationFailed):
        authenticate(token.key)
