from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import AnnouncementViewSet, DiscountCodeViewSet

router = DefaultRouter()
router.register(r'discount-codes', DiscountCodeViewSet, basename='discount-code')
router.register(r'announcements', AnnouncementViewSet, basename='announcement')

urlpatterns = [
    path('', include(router.urls)),
]
