from datetime import timedelta

from django.conf import settings
from django.utils import timezone
from rest_framework.authentication import TokenAuthentication
from rest_framework.authtoken.models import Token
from rest_framework.exceptions import AuthenticationFailed

# Saves a database write on each of the requests that come together.
ACTIVITY_RESOLUTION = timedelta(seconds=15)


class ExpiringTokenAuthentication(TokenAuthentication):
    """
    DRF token auth, with sessions closed after AUTH_IDLE_TIMEOUT without requests,
    and AUTH_TOKEN_TTL after the login.

    A session is one token per user, replaced on each login. So `user.last_login` is
    when it started, and `token.created` is moved forward to be its last activity.
    """

    def authenticate_credentials(self, key):
        user, token = super().authenticate_credentials(key)
        now = timezone.now()
        idle = now - token.created
        # A token made by hand has no login, and must not last forever.
        started = user.last_login or user.date_joined

        if now - started > settings.AUTH_TOKEN_TTL:
            token.delete()
            raise AuthenticationFailed("Token has expired.")
        if idle > settings.AUTH_IDLE_TIMEOUT:
            token.delete()
            raise AuthenticationFailed("Your session was closed after a period of inactivity.")
        if idle > ACTIVITY_RESOLUTION:
            # Not token.save(), which would bring back a token deleted by a logout meanwhile.
            Token.objects.filter(pk=token.pk).update(created=now)
        return user, token
