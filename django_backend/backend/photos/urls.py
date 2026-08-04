from django.urls import path, include
from .views import photo as photo_views
from rest_framework.routers import DefaultRouter

router = DefaultRouter()
router.register(r'photos', photo_views.PhotoViewSet)

urlpatterns = [
    path('', include(router.urls)),
]