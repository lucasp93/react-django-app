from rest_framework import serializers
from ..models.user import User

class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "username", "role", "email", "created_at", "updated_at"]
        read_only_fields = ["id", "created_at", "updated_at"]

    def validate(self, data):
        valid_roles = [choice[0] for choice in User.ROLE_CHOICES]
        if 'role' in data and data['role'] not in valid_roles:
            raise serializers.ValidationError({"role": f"Invalid role. Must be one of: {', '.join(valid_roles)}"})
        return data