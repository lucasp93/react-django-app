import io
import os
import re
import subprocess
import sys
from urllib.parse import parse_qs, urlsplit

import pytest
from django.conf import settings
from django.core.mail import EmailMessage

from apps.users.password_reset import send_reset_link
from core.email_backend import ReadableConsoleBackend


def printed(stream=None, **fields):
    stream = stream or io.StringIO()
    values = {"subject": "Hello", "body": "Text", "from_email": "site@example.com", "to": ["ann@example.com"]}
    assert ReadableConsoleBackend(stream=stream).send_messages([EmailMessage(**{**values, **fields})]) == 1
    return stream


def test_shows_the_email():
    assert printed().getvalue() == (
        f"Subject: Hello\nFrom: site@example.com\nTo: ann@example.com\n\nText\n{'-' * 79}\n"
    )


def test_shows_every_kind_of_recipient():
    text = printed(
        to=["a@example.com", "b@example.com"],
        cc=["c@example.com"],
        bcc=["d@example.com"],
        reply_to=["e@example.com"],
    ).getvalue()
    assert "To: a@example.com, b@example.com\n" in text
    assert "Cc: c@example.com\n" in text
    assert "Bcc: d@example.com\n" in text
    assert "Reply-To: e@example.com\n" in text


@pytest.mark.parametrize(
    "line",
    [
        f"https://studio.example.com/reset-password/confirm#uid=MQ&token={'a' * 120}",
        "x" * 2000,
        "Hola Tomás, ¿qué tal? 📷",
        "Total: $21.00 = 3 x $7.00",
    ],
)
def test_lines_are_neither_cut_nor_encoded(line):
    assert f"\n{line}\n" in printed(body=f"Before\n{line}\nAfter").getvalue()


def test_keeps_lines_and_tabs():
    assert "one\ntwo\n\tthree\n" in printed(body="one\r\ntwo\n\tthree").getvalue()


@pytest.mark.parametrize(
    "character",
    ["\x1b", "\x07", "\x08", "\x00", "\x7f", "\x9b", "\r", "‮", " "],
)
@pytest.mark.parametrize("field", ["subject", "body"])
def test_escapes_what_could_control_the_terminal(field, character):
    text = printed(**{field: f"a{character}b"}).getvalue()
    assert character not in text
    assert f"a{character.encode('unicode_escape').decode('ascii')}b" in text


def test_a_header_stays_on_one_line():
    text = printed(to=["ann@example.com\nBcc: x@example.com"]).getvalue()
    assert "To: ann@example.com\\nBcc: x@example.com\n" in text


def test_works_in_a_terminal_that_is_not_utf8():
    raw = io.BytesIO()
    stream = printed(stream=io.TextIOWrapper(raw, encoding="ascii"), body="Tomás")
    stream.flush()
    assert b"Tom\\xe1s" in raw.getvalue()


@pytest.mark.django_db
@pytest.mark.parametrize("username", ["ann", "tomás"])
def test_the_printed_reset_link_works(api, make_user, settings, monkeypatch, username):
    terminal = io.StringIO()
    monkeypatch.setattr("sys.stdout", terminal)
    settings.EMAIL_BACKEND = "core.email_backend.ReadableConsoleBackend"
    user = make_user(username=username)
    assert send_reset_link(user)

    link = re.search(r"https://\S+", terminal.getvalue())[0]
    secret = {key: values[0] for key, values in parse_qs(urlsplit(link).fragment).items()}
    data = {**secret, "password": "brand-new-passphrase-42"}
    assert api.post("/api/auth/password-reset/confirm/", data, format="json").status_code == 204


@pytest.mark.parametrize(
    "host, backend",
    [
        ("", "core.email_backend.ReadableConsoleBackend"),
        ("smtp.example.com", "django.core.mail.backends.smtp.EmailBackend"),
    ],
)
def test_is_only_used_without_smtp(host, backend):
    # In another process, as the settings choose it when they load.
    result = subprocess.run(
        [sys.executable, "-B", "-c", "from core import settings; print(settings.EMAIL_BACKEND)"],
        cwd=settings.BASE_DIR,
        env={**os.environ, "EMAIL_HOST": host},
        capture_output=True,
        text=True,
        check=True,
    )
    assert result.stdout.strip() == backend
