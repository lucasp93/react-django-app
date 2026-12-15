"""
The link to change a forgotten password.

Django's token needs no table. It stops working when it expires, and when the
password, the email or the last login of the user change, so it works only once.
"""

import logging
from urllib.parse import urlencode

from django.conf import settings
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import EmailMessage
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode

from .models import User

logger = logging.getLogger(__name__)


def minutes_valid():
    return settings.PASSWORD_RESET_TIMEOUT // 60


def reset_link(user):
    params = urlencode({
        "uid": urlsafe_base64_encode(force_bytes(user.pk)),
        "token": default_token_generator.make_token(user),
    })
    # The address comes from the settings: the Host header can be forged. The secret goes after
    # the #, which browsers send neither to servers nor in the Referer.
    return f"{settings.FRONTEND_URL}/reset-password/confirm#{params}"


def send_reset_link(user):
    """Emails the link to the address of the account, never to the one typed. Returns whether it was sent."""
    email = EmailMessage(
        subject="Change your password",
        body="\n".join([
            f"Hello {user.username},",
            "",
            "Open this link to choose a new password:",
            "",
            reset_link(user),
            "",
            f"It works once, for {minutes_valid()} minutes.",
            "If you didn't ask for it, ignore this email: your password stays the same.",
        ]),
        to=[user.email],
    )
    try:
        email.send()
    except OSError:  # Includes SMTPException, timeouts and refused connections.
        logger.exception("Password reset email for user %s could not be sent.", user.pk)
        return False
    return True


def user_for_link(uid, token):
    """
    The user of a valid link, or None. The row stays locked until the transaction
    ends, so that one link cannot be used twice at the same time.
    """
    try:
        pk = int(urlsafe_base64_decode(uid).decode())
    except (ValueError, OverflowError):
        return None
    user = User.objects.select_for_update(no_key=True).filter(pk=pk, is_active=True).first()
    return user if user and default_token_generator.check_token(user, token) else None
