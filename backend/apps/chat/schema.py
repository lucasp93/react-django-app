from drf_spectacular.utils import inline_serializer
from rest_framework import serializers

ChatReplySerializer = inline_serializer("ChatReply", {"reply": serializers.CharField(help_text="Markdown.")})
