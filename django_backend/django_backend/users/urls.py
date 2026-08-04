from django.urls import path, include
from .views import user as user_views
from rest_framework.routers import DefaultRouter

router = DefaultRouter()
router.register(r'users', user_views.UserViewSet)

urlpatterns = [
    path('', include(router.urls)),
]