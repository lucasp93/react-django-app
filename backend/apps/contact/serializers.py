from rest_framework import serializers

from ..app_settings.models import AppSettings


class ContactSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=100)
    email = serializers.EmailField()
    phone = serializers.CharField(max_length=30, required=False, allow_blank=True)
    event = serializers.CharField(help_text="An album type of the settings, or `other`.")
    date = serializers.DateField(required=False)
    message = serializers.CharField(max_length=5000)

    def validate_event(self, value):
        if value != "other" and value not in AppSettings.load().values_of("album_types"):
            raise serializers.ValidationError(f'"{value}" is not a valid choice.', code="invalid_choice")
        return value

    def validate_name(self, value):
        # The name goes in the subject, and email headers cannot contain newlines.
        return " ".join(value.split())
