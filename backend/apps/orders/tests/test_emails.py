from smtplib import SMTPRecipientsRefused

import pytest

from apps.orders.emails import send_order_confirmation

pytestmark = pytest.mark.django_db


@pytest.fixture
def order(make_order):
    return make_order(
        items=[
            {"quantity": 3},
            {"photo_name": "Forest", "size": "8x10", "unit_price": "12.00"},
        ]
    )


def test_sends_the_summary_to_the_client(order, mailoutbox):
    assert send_order_confirmation(order) is True
    [message] = mailoutbox
    assert message.to == ["carla@example.com"]
    assert message.subject == f"Your order {order.number}"
    assert message.body == (
        "Hello Carla,\n"
        "\n"
        f"Thank you for your order. Your order number is {order.number}.\n"
        "\n"
        "- 3 x Beach (4x6 in): $9.00\n"
        "- 1 x Forest (8x10 in): $12.00\n"
        "\n"
        "Total: $21.00\n"
        "\n"
        "We will contact you soon with the next steps."
    )


def test_replies_go_to_the_photographer(order, mailoutbox):
    send_order_confirmation(order)
    assert mailoutbox[0].reply_to == ["photographer@example.com"]


def test_works_without_a_contact_email(order, settings, mailoutbox):
    settings.CONTACT_EMAIL = ""
    assert send_order_confirmation(order) is True
    assert mailoutbox[0].reply_to == []


@pytest.mark.parametrize("error", [SMTPRecipientsRefused({}), TimeoutError(), ConnectionRefusedError()])
def test_reports_delivery_failures(order, monkeypatch, caplog, error):
    def fail(*args, **kwargs):
        raise error

    monkeypatch.setattr("apps.orders.emails.EmailMessage.send", fail)
    assert send_order_confirmation(order) is False
    assert order.number in caplog.text
