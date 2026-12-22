import re

import pytest

from apps.discounts.models import DiscountCode, normalize_code, random_code

pytestmark = pytest.mark.django_db


def test_random_codes_look_like_xxxx_xxxx_without_confusing_characters():
    for _ in range(50):
        assert re.fullmatch(r"[A-Z2-9]{4}-[A-Z2-9]{4}", random_code())
        assert not set(random_code()) & set("01OIL")


def test_normalize():
    assert normalize_code(" ab12 - cd34 ") == "AB12-CD34"


def test_create_random_gives_unique_codes_with_all_the_uses_left():
    codes = {DiscountCode.create_random(percentage=10, max_uses=5).code for _ in range(20)}
    assert len(codes) == 20
    code = DiscountCode.objects.first()
    assert (code.max_uses, code.uses_left, code.status) == (5, 5, "unused")


def test_create_random_tries_again_when_the_code_exists(monkeypatch):
    first = DiscountCode.create_random(percentage=10)
    names = iter([first.code, "NEWC-ODE2"])
    monkeypatch.setattr("apps.discounts.models.random_code", lambda: next(names))
    assert DiscountCode.create_random(percentage=10).code == "NEWC-ODE2"


def test_use_takes_one_and_is_used_at_zero():
    code = DiscountCode.create_random(percentage=10, max_uses=2)
    assert DiscountCode.use(code.code.lower()).uses_left == 1
    assert DiscountCode.use(code.code).status == "used"
    assert DiscountCode.use(code.code) is None
    code.refresh_from_db()
    assert code.uses_left == 0


def test_use_of_an_unknown_code():
    assert DiscountCode.use("NOPE-NOPE") is None
