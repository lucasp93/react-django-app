from drf_spectacular.utils import inline_serializer
from rest_framework import serializers

SendCodesResultSerializer = inline_serializer(
    "SendCodesResult",
    {
        "sent": serializers.IntegerField(),
        "failed": serializers.ListField(child=serializers.CharField(), help_text="Usernames."),
    },
)
CodeCheckSerializer = inline_serializer(
    "CodeCheck", {"code": serializers.CharField(), "percentage": serializers.IntegerField()}
)
