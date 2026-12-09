from django.shortcuts import get_object_or_404
from rest_framework.response import Response
from rest_framework import viewsets
from ..users.models import User
from ..users.serializers import UserSerializer
from rest_framework.permissions import AllowAny, IsAuthenticated
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework.filters import SearchFilter, OrderingFilter
from rest_framework.decorators import action

class UserViewSet(viewsets.ModelViewSet):
    """
    Standard CRUD actions for Users
    """

    permission_classes = [IsAuthenticated]

    queryset = User.objects.all().order_by("id")
    serializer_class = UserSerializer

    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_fields = ["username", "email", "role", "last_login"]
    search_fields = ["username", "email"]  # Enable partial searching via ?search=
    ordering_fields = ["date_joined", "username"]

    def get_permissions(self):
        """
        Instiated and returns the list of permissions that this view required.
        """
        if self.action in ["create"]:
            permission_classes = [AllowAny]
        else:
            permission_classes = [IsAuthenticated]

        return [permission() for permission in permission_classes]

    @action(detail=False, methods=["get"], permission_classes=[IsAuthenticated])
    def me(self, request):
        """
        Returns the current user
        """
        serializer = UserSerializer(request.user)
        return Response(serializer.data)