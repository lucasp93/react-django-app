import logging

from django.conf import settings
from django.core.mail import EmailMessage
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from .serializers import ContactSerializer

logger = logging.getLogger(__name__)


class ContactView(APIView):
    """
    Emails a client's message to the photographer. Replying to that email
    answers the client directly.
    """

    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "contact"

    def post(self, request):
        serializer = ContactSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        if not settings.CONTACT_EMAIL:
            logger.error("Contact message not sent: CONTACT_EMAIL is not set.")
            return Response(
                {"detail": "The contact form is not available right now. Please try again later."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        event = dict(ContactSerializer.EVENT_CHOICES)[data["event"]]
        email = EmailMessage(
            subject=f"New contact: {data['name']} ({event})",
            body="\n".join([
                f"Name: {data['name']}",
                f"Email: {data['email']}",
                f"Phone: {data.get('phone') or '-'}",
                f"Type of session: {event}",
                f"Preferred date: {data.get('date') or '-'}",
                "",
                data["message"],
            ]),
            to=[settings.CONTACT_EMAIL],
            reply_to=[data["email"]],
        )
        try:
            email.send()
        except OSError:  # Includes SMTPException, timeouts and refused connections.
            logger.exception("Contact message could not be sent.")
            return Response(
                {"detail": "Your message could not be sent. Please try again later."},
                status=status.HTTP_502_BAD_GATEWAY,
            )
        return Response(status=status.HTTP_204_NO_CONTENT)
