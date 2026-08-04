from django.urls import path, include
from .views import album as album_views
from rest_framework.routers import DefaultRouter

router = DefaultRouter()
router.register(r'albums', album_views.AlbumViewSet)

urlpatterns = [
    path('', include(router.urls)),
]