from rest_framework import serializers

MAX_MESSAGES = 20
MAX_MESSAGE_LENGTH = 1000


class ChatMessageSerializer(serializers.Serializer):
    role = serializers.ChoiceField(choices=["user", "assistant"])
    content = serializers.CharField(max_length=MAX_MESSAGE_LENGTH)


class ChatSerializer(serializers.Serializer):
    """The conversation so far, oldest first. The last message is the one to answer."""

    messages = ChatMessageSerializer(many=True, allow_empty=False, max_length=MAX_MESSAGES)

    def validate_messages(self, messages):
        if messages[-1]["role"] != "user":
            raise serializers.ValidationError("The last message must be from the user.")
        return messages
