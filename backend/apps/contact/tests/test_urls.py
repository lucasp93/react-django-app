from django.urls import resolve, reverse

from apps.contact.views import ContactView


def test_route():
    assert reverse("contact") == "/api/contact/"
    assert resolve("/api/contact/").func.view_class is ContactView
