from decimal import Decimal

# Print sizes (in inches) and their price. This is the only place to change them:
# the website reads them from /api/orders/sizes/.
PHOTO_PRICES = {
    "4x6": Decimal("3.00"),
    "5x7": Decimal("5.00"),
    "8x10": Decimal("12.00"),
    "11x14": Decimal("25.00"),
    "16x20": Decimal("45.00"),
}

# Also in frontend/src/cart/CartContext.ts.
CURRENCY_SYMBOL = "$"
