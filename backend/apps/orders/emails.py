import logging

from django.conf import settings
from django.core.mail import EmailMessage

from .pricing import CURRENCY_SYMBOL

logger = logging.getLogger(__name__)


def send_order_confirmation(order):
    """
    Emails the order summary to the client. Returns whether it was sent: the
    order is already saved, so a mail problem must not make it fail.
    """
    lines = [
        f"- {item.quantity} x {item.photo_name} ({item.size} in): {CURRENCY_SYMBOL}{item.subtotal:.2f}"
        for item in order.items.all()
    ]
    email = EmailMessage(
        subject=f"Your order {order.number}",
        body="\n".join([
            f"Hello {order.first_name},",
            "",
            f"Thank you for your order. Your order number is {order.number}.",
            "",
            *lines,
            "",
            f"Total: {CURRENCY_SYMBOL}{order.total:.2f}",
            "",
            "We will contact you soon with the next steps.",
        ]),
        to=[order.email],
        reply_to=[settings.CONTACT_EMAIL] if settings.CONTACT_EMAIL else None,
    )
    try:
        email.send()
    except OSError:  # Includes SMTPException, timeouts and refused connections.
        logger.exception("Confirmation email for %s could not be sent.", order.number)
        return False
    return True
