from decimal import Decimal

from apps.orders.pricing import CURRENCY_SYMBOL, PHOTO_PRICES


def test_prices():
    """Update this when changing the prices on purpose."""
    assert list(PHOTO_PRICES.items()) == [
        ("4x6", Decimal("3.00")),
        ("5x7", Decimal("5.00")),
        ("8x10", Decimal("12.00")),
        ("8x12", Decimal("15.00")),
        ("11x14", Decimal("25.00")),
        ("12x18", Decimal("30.00")),
        ("16x20", Decimal("45.00")),
        ("20x30", Decimal("75.00")),
        ("24x36", Decimal("95.00")),
    ]


def test_currency():
    assert CURRENCY_SYMBOL == "$"
