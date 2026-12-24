"""The database is only read for the album types of the settings."""

from smtplib import SMTPAuthenticationError

import pytest

URL = "/api/contact/"
DATA = {
    "name": "Ann Client",
    "email": "ann@example.com",
    "phone": "555 1234",
    "event": "wedding",
    "date": "2027-05-20",
    "message": "Hello!\nAre you available?",
}

pytestmark = pytest.mark.django_db


def send(api, **overrides):
    data = {key: value for key, value in {**DATA, **overrides}.items() if value is not None}
    return api.post(URL, data, format="json")


def test_emails_the_photographer(api, mailoutbox):
    assert send(api).status_code == 204
    [message] = mailoutbox
    assert message.to == ["photographer@example.com"]
    assert message.reply_to == ["ann@example.com"]
    assert message.subject == "New contact: Ann Client (Wedding)"
    assert message.body == (
        "Name: Ann Client\n"
        "Email: ann@example.com\n"
        "Phone: 555 1234\n"
        "Type of session: Wedding\n"
        "Preferred date: 2027-05-20\n"
        "\n"
        "Hello!\nAre you available?"
    )


def test_phone_and_date_are_optional(api, mailoutbox):
    assert send(api, phone=None, date=None, event="other").status_code == 204
    [message] = mailoutbox
    assert message.subject == "New contact: Ann Client (Other)"
    assert "Phone: -\n" in message.body
    assert "Preferred date: -\n" in message.body


@pytest.mark.parametrize(
    "field, value", [("name", ""), ("email", "nope"), ("event", "x"), ("message", " "), ("date", "soon")]
)
def test_rejects_invalid_data(api, mailoutbox, field, value):
    response = send(api, **{field: value})
    assert response.status_code == 400
    assert field in response.json()
    assert mailoutbox == []


def test_newlines_in_the_name_cannot_inject_headers(api, mailoutbox):
    assert send(api, name="Ann\r\nBcc: victim@example.com").status_code == 204
    [message] = mailoutbox
    assert message.subject == "New contact: Ann Bcc: victim@example.com (Wedding)"
    assert message.recipients() == ["photographer@example.com"]


@pytest.mark.parametrize("error", [SMTPAuthenticationError(535, b"bad"), TimeoutError(), ConnectionRefusedError()])
def test_reports_delivery_failures(api, monkeypatch, caplog, error):
    def fail(*args, **kwargs):
        raise error

    monkeypatch.setattr("apps.contact.views.EmailMessage.send", fail)
    response = send(api)
    assert response.status_code == 502
    assert response.json() == {"detail": "Your message could not be sent. Please try again later."}
    assert "Contact message could not be sent." in caplog.text


def test_reports_a_missing_recipient(api, settings, caplog, mailoutbox):
    settings.CONTACT_EMAIL = ""
    response = send(api)
    assert response.status_code == 503
    assert "not available" in response.json()["detail"]
    assert "CONTACT_EMAIL is not set" in caplog.text
    assert mailoutbox == []


def test_ignores_credentials(api):
    api.credentials(HTTP_AUTHORIZATION="Token stale")
    assert send(api).status_code == 204


@pytest.mark.parametrize("method", ["get", "put", "patch", "delete"])
def test_only_accepts_post(api, method):
    assert getattr(api, method)(URL).status_code == 405


def test_allows_ten_per_hour(api, mailoutbox):
    assert [send(api).status_code for _ in range(11)] == [204] * 10 + [429]
    assert len(mailoutbox) == 10


def test_limit_is_per_client_address(api):
    for _ in range(10):
        send(api)
    assert api.post(URL, DATA, format="json", REMOTE_ADDR="10.0.0.2").status_code == 204


def test_limit_cannot_be_bypassed_with_a_header(api):
    statuses = [api.post(URL, DATA, format="json", HTTP_X_FORWARDED_FOR=f"1.1.1.{n}").status_code for n in range(11)]
    assert statuses[-1] == 429
