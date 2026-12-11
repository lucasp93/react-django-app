from rest_framework import serializers

from ..albums.models import Album


class ContactSerializer(serializers.Serializer):
    EVENT_CHOICES = [*Album.EVENT_CHOICES, ("other", "Other")]

    name = serializers.CharField(max_length=100)
    email = serializers.EmailField()
    phone = serializers.CharField(max_length=30, required=False, allow_blank=True)
    event = serializers.ChoiceField(choices=EVENT_CHOICES)
    date = serializers.DateField(required=False)
    message = serializers.CharField(max_length=5000)

    def validate_name(self, value):
        # The name goes in the subject, and email headers cannot contain newlines.
        return " ".join(value.split())
