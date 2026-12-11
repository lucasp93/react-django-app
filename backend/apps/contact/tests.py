from smtplib import SMTPAuthenticationError
from unittest.mock import patch

from django.core import mail
from django.core.cache import cache
from django.test import SimpleTestCase, override_settings
from rest_framework.test import APIClient


@override_settings(CONTACT_EMAIL="photographer@example.com")
class ContactTests(SimpleTestCase):
    def setUp(self):
        cache.clear()  # Throttle counters live in the cache.
        self.addCleanup(cache.clear)

    def send(self, **overrides):
        data = {
            "name": "Ann Client",
            "email": "ann@example.com",
            "phone": "555 1234",
            "event": "wedding",
            "date": "2027-05-20",
            "message": "Hello!\nAre you available?",
            **overrides,
        }
        data = {key: value for key, value in data.items() if value is not None}
        return APIClient().post("/api/contact/", data, format="json")

    def test_emails_client_information_to_photographer(self):
        self.assertEqual(self.send().status_code, 204)
        [message] = mail.outbox
        self.assertEqual(message.to, ["photographer@example.com"])
        self.assertEqual(message.reply_to, ["ann@example.com"])
        self.assertEqual(message.subject, "New contact: Ann Client (Wedding)")
        for text in ("Ann Client", "ann@example.com", "555 1234", "2027-05-20", "Hello!\nAre you available?"):
            self.assertIn(text, message.body)

    def test_phone_and_date_are_optional(self):
        self.assertEqual(self.send(phone=None, date=None, event="other").status_code, 204)

    def test_rejects_invalid_data(self):
        for field, value in (("name", ""), ("email", "nope"), ("event", "x"), ("message", " "), ("date", "soon")):
            response = self.send(**{field: value})
            self.assertEqual(response.status_code, 400, field)
            self.assertIn(field, response.data)
        self.assertEqual(mail.outbox, [])

    def test_newlines_in_name_cannot_inject_headers(self):
        self.assertEqual(self.send(name="Ann\r\nBcc: victim@example.com").status_code, 204)
        self.assertEqual(mail.outbox[0].subject, "New contact: Ann Bcc: victim@example.com (Wedding)")
        self.assertEqual(mail.outbox[0].recipients(), ["photographer@example.com"])

    def test_reports_delivery_failures(self):
        for error in (SMTPAuthenticationError(535, b"bad"), TimeoutError()):
            with (
                patch("apps.contact.views.EmailMessage.send", side_effect=error),
                self.assertLogs("apps.contact.views", "ERROR"),
            ):
                self.assertEqual(self.send().status_code, 502)

    @override_settings(CONTACT_EMAIL="")
    def test_reports_missing_recipient(self):
        with self.assertLogs("apps.contact.views", "ERROR"):
            self.assertEqual(self.send().status_code, 503)

    def test_is_rate_limited(self):
        statuses = [self.send().status_code for _ in range(11)]
        self.assertEqual(statuses, [204] * 10 + [429])
