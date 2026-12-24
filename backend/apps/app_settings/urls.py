from django.urls import path

from .views import AppSettingsView, SettingsUsageView

urlpatterns = [
    path('settings/', AppSettingsView.as_view(), name='app-settings'),
    path('settings/usage/', SettingsUsageView.as_view(), name='app-settings-usage'),
]
