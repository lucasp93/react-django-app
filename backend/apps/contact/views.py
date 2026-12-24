import logging

from django.conf import settings
from django.core.mail import EmailMessage
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from ..app_settings.models import AppSettings
from ..schema import NO_CONTENT, TOO_MANY, detail, invalid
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

    @extend_schema(
        summary="Send a message to the photographer",
        description="The contact form: emails the message and the session details to the photographer, who can reply directly to the sender. Limited to 10 messages per hour from each address.",
        request=ContactSerializer,
        responses={
            204: NO_CONTENT,
            400: invalid(),
            429: TOO_MANY,
            502: detail("The email could not be sent."),
            503: detail("The contact form is not configured."),
        },
    )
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

        event = "Other" if data["event"] == "other" else AppSettings.load().label("album_types", data["event"])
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
