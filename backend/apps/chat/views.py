import logging

from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from . import service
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
