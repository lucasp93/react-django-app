import logging

from django.conf import settings
from django.core.mail import EmailMessage, get_connection

from .models import DiscountCode

logger = logging.getLogger(__name__)


def _email(user, code, message, connection):
    return EmailMessage(
        subject="Your discount code",
        body="\n".join([
            f"Hello {user.first_name or user.username},",
            "",
            message,
            "",
            f"Your code: {code.code}",
            f"Discount: {code.percentage}%",
            f"Valid until: {code.expires_on:%B %d, %Y} (UTC), for one order.",
            "",
            f"Use it in the checkout: {settings.FRONTEND_URL}",
        ]),
        to=[user.email],
        reply_to=[settings.CONTACT_EMAIL] if settings.CONTACT_EMAIL else None,
        connection=connection,
    )


def send_codes(users, message, percentage, expires_on):
    """
    Emails each user a single-use code of their own. Returns how many were sent and the usernames
    of those that failed, or None if the mail server cannot be reached, in which case nothing is made.
    A code whose email fails is deleted, as nobody received it.
    """
    connection = get_connection()
    try:
        connection.open()
    except OSError:  # Includes SMTPException, timeouts and refused connections.
        logger.exception("Could not connect to the mail server to send discount codes.")
        return None

    sent, failed = 0, []
    try:
        for user in users:
            code = DiscountCode.create_random(percentage=percentage, expires_on=expires_on)
            try:
                _email(user, code, message, connection).send()
            except OSError:
                logger.exception("Discount code email for user %s could not be sent.", user.pk)
                code.delete()
                failed.append(user.username)
                # A broken connection would fail every email after this one: the next opens a new one.
                _close(connection)
            else:
                sent += 1
    finally:
        _close(connection)
    return sent, failed


def _close(connection):
    try:
        connection.close()
    except OSError:
        logger.warning("The connection to the mail server did not close cleanly.", exc_info=True)
