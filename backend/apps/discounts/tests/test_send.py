from datetime import timedelta
from smtplib import SMTPException

import pytest
from django.core import mail
from django.core.mail.backends.locmem import EmailBackend
from django.utils import timezone

from apps.discounts.models import DiscountCode

pytestmark = pytest.mark.django_db

URL = "/api/discount-codes/"
SEND_URL = f"{URL}send/"
RECIPIENTS_URL = f"{URL}recipients/"


def day(offset):
    return timezone.localdate() + timedelta(days=offset)


def body(*users, **fields):
    return {"users": [u.pk for u in users], "message": "Happy holidays!", "percentage": 20, "expires_on": day(7), **fields}


class TestRecipients:
    def test_lists_enabled_users_that_are_not_admins(self, as_admin, make_user):
        member, editor = make_user(), make_user("editor")
        make_user(is_active=False)
        response = as_admin.get(RECIPIENTS_URL)
        assert response.status_code == 200
        assert response.json() == [
            {"id": u.pk, "username": u.username, "email": u.email} for u in (editor, member)
        ]

    def test_only_admins(self, api, as_member):
        assert api.get(RECIPIENTS_URL).status_code == 401
        assert as_member.get(RECIPIENTS_URL).status_code == 403


class TestSend:
    def test_emails_each_user_their_own_code(self, as_admin, make_user):
        users = [make_user(), make_user()]
        response = as_admin.post(SEND_URL, body(*users), format="json")
        assert response.status_code == 200
        assert response.json() == {"sent": 2, "failed": []}
        codes = list(DiscountCode.objects.order_by("id"))
        assert [(c.percentage, c.max_uses, c.uses_left, c.expires_on) for c in codes] == [(20, 1, 1, day(7))] * 2
        assert sorted(m.to[0] for m in mail.outbox) == sorted(u.email for u in users)
        for message in mail.outbox:
            assert "Happy holidays!" in message.body
            assert sum(c.code in message.body for c in codes) == 1

    def test_only_admins(self, as_member, member):
        assert as_member.post(SEND_URL, body(member), format="json").status_code == 403
        assert not DiscountCode.objects.exists()

    @pytest.mark.parametrize("fields", [
        {"users": []},
        {"users": [999999]},
        {"message": " "},
        {"message": "x" * 2001},
        {"percentage": 0},
        {"expires_on": day(-1)},
        {"expires_on": ""},
    ])
    def test_rejects_invalid_data(self, as_admin, member, fields):
        assert as_admin.post(SEND_URL, body(member, **fields), format="json").status_code == 400
        assert not DiscountCode.objects.exists()
        assert not mail.outbox

    def test_admins_cannot_receive_codes(self, as_admin, admin):
        assert as_admin.post(SEND_URL, body(admin), format="json").status_code == 400

    def test_a_failed_email_leaves_no_code(self, as_admin, make_user, monkeypatch):
        good, bad = make_user(), make_user()
        send = EmailBackend.send_messages

        def fail_for_bad(backend, messages):
            if messages[0].to == [bad.email]:
                raise SMTPException
            return send(backend, messages)

        monkeypatch.setattr(EmailBackend, "send_messages", fail_for_bad)
        response = as_admin.post(SEND_URL, body(good, bad), format="json")
        assert response.json() == {"sent": 1, "failed": [bad.username]}
        assert DiscountCode.objects.count() == 1

    def test_nothing_is_made_without_a_mail_server(self, as_admin, member, monkeypatch):
        def refuse(backend):
            raise ConnectionRefusedError

        monkeypatch.setattr(EmailBackend, "open", refuse)
        assert as_admin.post(SEND_URL, body(member), format="json").status_code == 502
        assert not DiscountCode.objects.exists()


class TestExpiration:
    def test_works_on_the_last_day(self, api, make_code):
        code = make_code(expires_on=day(0))
        assert code.status == "unused"
        assert api.post(f"{URL}validate/", {"code": code.code}, format="json").status_code == 200
        assert DiscountCode.use(code.code)

    def test_is_used_and_not_valid_afterwards(self, api, as_admin, make_code):
        expired, forever = make_code(expires_on=day(-1)), make_code()
        assert expired.status == "used"
        assert api.post(f"{URL}validate/", {"code": expired.code}, format="json").status_code == 400
        assert DiscountCode.use(expired.code) is None
        assert [c["code"] for c in as_admin.get(URL, {"status": "used"}).json()] == [expired.code]
        assert [c["code"] for c in as_admin.get(URL, {"status": "unused"}).json()] == [forever.code]


class TestCreateWithDate:
    def test_the_date_is_optional(self, as_admin):
        dated = as_admin.post(URL, {"percentage": 10, "max_uses": 1, "expires_on": day(3)}, format="json")
        forever = as_admin.post(URL, {"percentage": 10, "max_uses": 1}, format="json")
        assert (dated.status_code, forever.status_code) == (201, 201)
        assert [dated.json()[0]["expires_on"], forever.json()[0]["expires_on"]] == [day(3).isoformat(), None]

    def test_rejects_a_past_date(self, as_admin):
        response = as_admin.post(URL, {"percentage": 10, "max_uses": 1, "expires_on": day(-1)}, format="json")
        assert response.status_code == 400

    def test_the_date_cannot_be_edited(self, as_admin, make_code):
        code = make_code()
        assert as_admin.patch(f"{URL}{code.pk}/", {"expires_on": day(3)}, format="json").status_code == 400
