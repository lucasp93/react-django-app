import logging

from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from ..schema import TOO_MANY, detail, invalid
from . import service
from .schema import ChatReplySerializer
from .serializers import ChatSerializer

logger = logging.getLogger(__name__)


class ChatView(APIView):
    """
    The website's assistant. Public, like the pages it talks about. The client
    sends the whole conversation each time: nothing is stored.
    """

    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "chat"

    @extend_schema(
        summary="Ask the chatbot",
        description="Answers questions about the website, such as prices, contact details, albums and photos. Send the whole conversation each time, ending with the user's message: nothing is stored. Limited to 60 requests per hour from each address.",
        request=ChatSerializer,
        responses={
            200: ChatReplySerializer,
            400: invalid(),
            429: TOO_MANY,
            502: detail("The AI provider failed."),
            503: detail("The chatbot is not configured."),
        },
    )
    def post(self, request):
        serializer = ChatSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            reply = service.answer(serializer.validated_data["messages"])
        except service.ChatNotConfigured:
            logger.error("Chatbot not available: GEMINI_API_KEY or CHATBOT_MODELS is not set.")
            code = status.HTTP_503_SERVICE_UNAVAILABLE
        except service.ChatUnavailable:
            code = status.HTTP_502_BAD_GATEWAY
        else:
            return Response({"reply": reply})
        # Nothing about the cause reaches the visitor: it is in the log.
        return Response({"detail": "The assistant is not available right now. Please try again later."}, status=code)
