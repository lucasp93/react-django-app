from calendar import monthrange
from collections import Counter
from datetime import date, datetime, time, timedelta
from decimal import Decimal

from django.db.models import Count, Max, Q, Sum
from django.db.models.functions import Coalesce, Lower, TruncDay, TruncMonth
from django.utils import timezone

from .models import Order, OrderItem

TOP_PHOTOS = 5
MIN_MONTHS = 12


def order_stats(tz, year=None, month=None):
    """
    Figures for the statistics page: of one month by day, or of one year or all of
    them by month. Only completed orders are counted as sales, because pending ones
    can still be cancelled. Days and months start at midnight in the `tz` time zone.
    """
    orders = Order.objects.order_by()
    months_with_orders = [
        start.date() for start in orders.datetimes("created_at", "month", tzinfo=tz)
    ]
    truncate = TruncMonth
    if month:
        dates = [date(year, month, day + 1) for day in range(monthrange(year, month)[1])]
        truncate = TruncDay
    elif year:
        dates = [date(year, number, 1) for number in range(1, 13)]
    else:
        today = timezone.localdate(timezone=tz)
        dates = months_until(today, since=months_with_orders[0] if months_with_orders else today)
    if year:
        end = dates[-1] + timedelta(days=1 if month else 31)
        orders = orders.filter(
            created_at__gte=datetime.combine(dates[0], time.min, tzinfo=tz),
            created_at__lt=datetime.combine(end, time.min, tzinfo=tz),
        )

    sold = Q(status=Order.STATUS_COMPLETED)
    counts = {status: Count("id", filter=Q(status=status)) for status, _ in Order.STATUS_CHOICES}
    totals = orders.aggregate(
        **counts,
        sales=Coalesce(Sum("total", filter=sold), Decimal(0)),
        sold_orders=Count("id", filter=sold),
        # Guests have no account, so the email is what identifies a customer.
        customers=Count(Lower("email"), filter=sold, distinct=True),
    )
    by_date = {
        row.pop("start").date(): row
        for row in orders.annotate(start=truncate("created_at", tzinfo=tz))
        .values("start")
        .annotate(**counts, sales=Coalesce(Sum("total", filter=sold), Decimal(0)))
    }
    top_photos = best_sellers(OrderItem.objects.filter(order__in=orders.filter(sold)))

    average = totals["sales"] / totals["sold_orders"] if totals["sold_orders"] else Decimal(0)
    empty = {**dict.fromkeys(counts, 0), "sales": Decimal(0)}
    return {
        # What can be chosen in the filter, whatever is chosen now.
        "months": [start.strftime("%Y-%m") for start in months_with_orders],
        "statuses": {status: totals[status] for status in counts},
        "sales": money(totals["sales"]),
        "customers": totals["customers"],
        "average_sale": money(average),
        "timeline": [
            {"date": start.isoformat(), **row, "sales": money(row["sales"])}
            for start in dates
            for row in [by_date.get(start, empty)]
        ],
        "top_photos": top_photos,
    }


def best_sellers(items):
    """
    The most sold photos, each one once and with its own name.

    Order items lose the id of a photo when it is deleted, and only keep copies of its
    name and image URL. So a deleted photo is identified by its image, which renaming
    doesn't change, and is the same as an existing one that has had that name and image
    (one deleted and uploaded again).
    """
    rows = list(
        items.values("photo_id", "photo__name", "photo__url", "photo_name", "photo_url")
        .annotate(quantity=Sum("quantity"), latest=Max("id"))
        .order_by("latest")
    )
    existing = [row for row in rows if row["photo_id"]]
    existing_by_picture = {(row["photo_name"], row["photo_url"]): row["photo_id"] for row in existing}
    # What a photo is now counts more than what another one was before.
    existing_by_picture.update({(row["photo__name"], row["photo__url"]): row["photo_id"] for row in existing})

    photos = {}
    for row in rows:
        key = row["photo_id"] or existing_by_picture.get((row["photo_name"], row["photo_url"]), row["photo_url"])
        photo = photos.setdefault(key, {"name": "", "sold": 0, "deleted": True})
        photo["sold"] += row["quantity"]
        if row["photo_id"]:
            photo.update(name=row["photo__name"], deleted=False)
        elif photo["deleted"]:
            photo["name"] = row["photo_name"]  # Its last one, as the rows go from older to newer.

    top = sorted(photos.values(), key=lambda photo: (-photo["sold"], photo["name"].lower()))[:TOP_PHOTOS]
    return [{"name": name, "sold": photo["sold"]} for name, photo in zip(distinct_names(top), top)]


def distinct_names(photos):
    """Different photos with one name: marks the deleted ones, numbered if several."""
    repeated = Counter(photo["name"] for photo in photos)
    deleted = Counter()
    names = []
    for photo in photos:
        name = photo["name"]
        if photo["deleted"] and repeated[name] > 1:
            deleted[name] += 1
            number = f" {deleted[name]}" if deleted[name] > 1 else ""
            name = f"{name} (deleted{number})"
        names.append(name)
    return names


def months_until(today, since):
    """First day of every month from `since` to `today`, and of at least MIN_MONTHS."""
    last = today.year * 12 + today.month - 1
    first = min(since.year * 12 + since.month - 1, last - MIN_MONTHS + 1)
    return [today.replace(year=month // 12, month=month % 12 + 1, day=1) for month in range(first, last + 1)]


def money(amount):
    return f"{amount:.2f}"
