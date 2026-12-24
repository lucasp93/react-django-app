"""
URL configuration for core project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/6.0/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from django.contrib import admin
from django.urls import path, include
from drf_spectacular.views import SpectacularAPIView, SpectacularRedocView, SpectacularSwaggerView

from apps.users import schema as users_schema  # noqa: F401  Registers the token scheme.
from apps.users.forms import AdminLoginForm

admin.site.login_form = AdminLoginForm

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/schema/', SpectacularAPIView.as_view(), name='schema'),
    path('api/docs/', SpectacularSwaggerView.as_view(url_name='schema'), name='swagger-ui'),
    path('api/redoc/', SpectacularRedocView.as_view(url_name='schema'), name='redoc'),
    path('api/', include('apps.users.urls')),
    path('api/', include('apps.urls')),
    path('api/', include('apps.albums.urls')),
    path('api/', include('apps.photos.urls')),
    path('api/', include('apps.contact.urls')),
    path('api/', include('apps.orders.urls')),
    path('api/', include('apps.chat.urls')),
    path('api/', include('apps.discounts.urls')),
    path('api/', include('apps.app_settings.urls')),
]
