from datetime import date, datetime, timedelta
from decimal import Decimal
from zoneinfo import ZoneInfo

import pytest

from apps.orders.stats import money, months_until, order_stats
from apps.photos.models import Photo

UTC = ZoneInfo("UTC")
NOW = datetime(2026, 6, 15, 12, tzinfo=UTC)


@pytest.fixture(autouse=True)
def frozen_now(monkeypatch):
    monkeypatch.setattr("django.utils.timezone.now", lambda: NOW)


class TestMoney:
    @pytest.mark.parametrize("amount, text", [("0", "0.00"), ("3.5", "3.50"), ("1234.567", "1234.57")])
    def test_two_decimals(self, amount, text):
        assert money(Decimal(amount)) == text


class TestMonthsUntil:
    def test_at_least_twelve_months(self):
        months = months_until(date(2026, 6, 15), since=date(2026, 5, 1))
        assert len(months) == 12
        assert (months[0], months[-1]) == (date(2025, 7, 1), date(2026, 6, 1))

    def test_goes_back_to_the_first_order(self):
        months = months_until(date(2026, 6, 15), since=date(2024, 11, 30))
        assert len(months) == 20
        assert (months[0], months[-1]) == (date(2024, 11, 1), date(2026, 6, 1))

    @pytest.mark.parametrize("today", [date(2026, 1, 31), date(2026, 12, 31), date(2028, 2, 29)])
    def test_consecutive_months_at_the_edges_of_a_year(self, today):
        months = months_until(today, since=today)
        assert months[-1] == today.replace(day=1)
        for previous, following in zip(months, months[1:]):
            assert (previous + timedelta(days=32)).replace(day=1) == following


@pytest.mark.django_db
class TestOrderStats:
    @pytest.mark.parametrize(
        "period, points, first, last",
        [
            ({}, 12, "2025-07-01", "2026-06-01"),
            ({"year": 2025}, 12, "2025-01-01", "2025-12-01"),
            ({"year": 2026, "month": 4}, 30, "2026-04-01", "2026-04-30"),
            ({"year": 2028, "month": 2}, 29, "2028-02-01", "2028-02-29"),
            ({"year": 2027, "month": 2}, 28, "2027-02-01", "2027-02-28"),
        ],
    )
    def test_without_orders(self, period, points, first, last):
        stats = order_stats(UTC, **period)
        assert stats["months"] == []
        assert stats["statuses"] == {"pending": 0, "completed": 0, "cancelled": 0}
        assert (stats["sales"], stats["average_sale"], stats["customers"]) == ("0.00", "0.00", 0)
        assert stats["top_photos"] == []
        timeline = stats["timeline"]
        assert (len(timeline), timeline[0]["date"], timeline[-1]["date"]) == (points, first, last)
        assert timeline[0] == {"date": first, "pending": 0, "completed": 0, "cancelled": 0, "sales": "0.00"}

    def test_only_completed_orders_are_sales(self, make_order):
        for status, total, email in (
            ("completed", "21.00", "carla@example.com"),
            ("completed", "3.00", "CARLA@example.com"),
            ("completed", "3.00", "bob@example.com"),
            ("pending", "100.00", "dan@example.com"),
            ("cancelled", "200.00", "eve@example.com"),
        ):
            make_order(status=status, total=total, email=email, created_at=NOW)

        stats = order_stats(UTC)
        assert stats["statuses"] == {"pending": 1, "completed": 3, "cancelled": 1}
        assert (stats["sales"], stats["average_sale"]) == ("27.00", "9.00")
        # The email identifies the customer, in any case.
        assert stats["customers"] == 2
        assert stats["timeline"][-1] == {
            "date": "2026-06-01", "pending": 1, "completed": 3, "cancelled": 1, "sales": "27.00",
        }

    def test_average_is_rounded_to_cents(self, make_order):
        for total in ("10.00", "10.00", "5.00"):
            make_order(status="completed", total=total, created_at=NOW)
        assert order_stats(UTC)["average_sale"] == "8.33"

    @pytest.mark.parametrize(
        "period, completed",
        [
            ({}, 4),
            ({"year": 2024}, 3),
            ({"year": 2024, "month": 12}, 2),
            ({"year": 2024, "month": 11}, 1),
            ({"year": 2025}, 1),
            ({"year": 2025, "month": 1}, 1),
            ({"year": 2023}, 0),
        ],
    )
    def test_period_limits(self, make_order, period, completed):
        # The first and last moments of December 2024, and the ones next to them.
        for moment in (
            datetime(2024, 11, 30, 23, 59, 59, tzinfo=UTC),
            datetime(2024, 12, 1, tzinfo=UTC),
            datetime(2024, 12, 31, 23, 59, 59, 999999, tzinfo=UTC),
            datetime(2025, 1, 1, tzinfo=UTC),
        ):
            make_order(status="completed", created_at=moment)

        stats = order_stats(UTC, **period)
        assert stats["statuses"]["completed"] == completed
        assert stats["sales"] == f"{completed * 21}.00"
        assert sum(point["completed"] for point in stats["timeline"]) == completed
        # The choices do not depend on the current one.
        assert stats["months"] == ["2024-11", "2024-12", "2025-01"]

    def test_all_time_starts_at_the_first_order(self, make_order):
        make_order(created_at=datetime(2024, 11, 20, tzinfo=UTC))
        timeline = order_stats(UTC)["timeline"]
        assert (len(timeline), timeline[0]["date"], timeline[0]["pending"]) == (20, "2024-11-01", 1)

    def test_groups_a_month_by_day(self, make_order):
        for day in (3, 3, 30):
            make_order(created_at=datetime(2026, 4, day, 10, tzinfo=UTC))
        timeline = order_stats(UTC, year=2026, month=4)["timeline"]
        assert {point["date"]: point["pending"] for point in timeline if point["pending"]} == {
            "2026-04-03": 2,
            "2026-04-30": 1,
        }

    @pytest.mark.parametrize("month", range(1, 13))
    def test_every_month_includes_its_last_moment(self, make_order, month):
        following = datetime(2028 + month // 12, month % 12 + 1, 1, tzinfo=UTC)
        make_order(created_at=following - timedelta(microseconds=1))
        make_order(created_at=following)
        assert order_stats(UTC, year=2028, month=month)["statuses"]["pending"] == 1

    @pytest.mark.parametrize(
        "zone, month",
        [("UTC", 3), ("America/Argentina/Buenos_Aires", 2), ("America/Los_Angeles", 2), ("Asia/Tokyo", 3)],
    )
    def test_months_start_at_midnight_in_the_time_zone(self, make_order, zone, month):
        make_order(created_at=datetime(2026, 3, 1, 1, tzinfo=UTC))
        tz = ZoneInfo(zone)

        everything = order_stats(tz)
        assert everything["months"] == [f"2026-{month:02}"]
        assert [point["date"] for point in everything["timeline"] if point["pending"]] == [f"2026-{month:02}-01"]
        assert order_stats(tz, year=2026, month=month)["statuses"]["pending"] == 1
        assert order_stats(tz, year=2026, month=5 - month)["statuses"]["pending"] == 0

    def test_days_across_a_daylight_saving_change(self, make_order):
        tz = ZoneInfo("America/Santiago")  # Its clocks change at midnight.
        make_order(created_at=datetime(2026, 9, 6, 12, tzinfo=tz))
        timeline = order_stats(tz, year=2026, month=9)["timeline"]
        assert [point["date"] for point in timeline if point["pending"]] == ["2026-09-06"]

    def test_top_photos(self, make_order, make_photo):
        sold = {"A": 2, "B": 9, "C": 5, "D": 5, "E": 1, "F": 3}
        items = [
            {"photo": make_photo(name=name), "photo_name": name, "quantity": number} for name, number in sold.items()
        ]
        make_order(status="completed", created_at=NOW, items=items)
        assert order_stats(UTC)["top_photos"] == [
            {"name": "B", "sold": 9},
            {"name": "C", "sold": 5},
            {"name": "D", "sold": 5},
            {"name": "F", "sold": 3},
            {"name": "A", "sold": 2},
        ]

    @pytest.mark.parametrize("status", ["pending", "cancelled"])
    def test_top_photos_ignore_unsold_orders(self, make_order, status):
        make_order(status=status, created_at=NOW, items=[{}])
        assert order_stats(UTC)["top_photos"] == []

    def test_top_photos_respect_the_period(self, make_order):
        make_order(status="completed", created_at=datetime(2024, 5, 5, tzinfo=UTC), items=[{}])
        assert order_stats(UTC, year=2025)["top_photos"] == []

    @pytest.fixture
    def sell(self, make_order):
        def make(photo, quantity=1):
            item = {"photo": photo, "photo_name": photo.name, "photo_url": photo.url, "quantity": quantity}
            make_order(status="completed", created_at=NOW, items=[item])

        return make

    def top(self):
        return order_stats(UTC)["top_photos"]

    def test_a_photo_renamed_then_deleted_is_listed_once(self, sell, make_photo):
        photo = make_photo(name="Beach")
        sell(photo, 2)
        photo.name = "Coast"
        photo.save()
        sell(photo, 3)
        photo.delete()
        assert self.top() == [{"name": "Coast", "sold": 5}]

    def test_a_photo_renamed_twice_then_deleted_has_its_last_name(self, sell, make_photo):
        photo = make_photo(name="Zebra")
        sell(photo)
        for name in ("Alpha", "Middle"):
            photo.name = name
            photo.save()
            sell(photo)
        photo.delete()
        assert self.top() == [{"name": "Middle", "sold": 3}]

    @pytest.mark.parametrize("times", [2, 3])
    def test_a_photo_uploaded_again_is_listed_once(self, sell, make_photo, times):
        for number in range(times):
            photo = make_photo(name="Beach", url="https://example.com/beach.jpg")
            sell(photo)
            if number < times - 1:
                photo.delete()
        assert self.top() == [{"name": "Beach", "sold": times}]

    def test_a_photo_uploaded_again_and_renamed_is_listed_once(self, sell, make_photo):
        old = make_photo(name="Beach", url="https://example.com/beach.jpg")
        sell(old)
        old.delete()
        new = make_photo(name="Beach", url="https://example.com/beach.jpg")
        sell(new)
        new.name = "Coast"
        new.save()
        assert self.top() == [{"name": "Coast", "sold": 2}]

    def test_different_deleted_photos_with_one_name_are_not_merged(self, sell, make_photo):
        for number, quantity in ((1, 5), (2, 3), (3, 1)):
            photo = make_photo(name="Beach", url=f"https://example.com/{number}.jpg")
            sell(photo, quantity)
            photo.delete()
        assert self.top() == [
            {"name": "Beach (deleted)", "sold": 5},
            {"name": "Beach (deleted 2)", "sold": 3},
            {"name": "Beach (deleted 3)", "sold": 1},
        ]

    def test_a_deleted_photo_is_told_from_a_new_one_with_its_name(self, sell, make_photo):
        old = make_photo(name="Beach", url="https://example.com/old.jpg")
        sell(old, 4)
        old.delete()
        sell(make_photo(name="Beach", url="https://example.com/new.jpg"), 2)
        assert self.top() == [{"name": "Beach (deleted)", "sold": 4}, {"name": "Beach", "sold": 2}]

    def test_existing_photos_with_one_image_stay_apart(self, sell, make_photo):
        for name in ("Anna", "Bea"):
            sell(make_photo(name=name, url="https://example.com/same.jpg"))
        assert self.top() == [{"name": "Anna", "sold": 1}, {"name": "Bea", "sold": 1}]

    def test_a_deleted_photo_does_not_go_to_another_with_its_image(self, sell, make_photo):
        deleted = make_photo(name="Anna", url="https://example.com/same.jpg")
        sell(deleted)
        deleted.delete()
        sell(make_photo(name="Bea", url="https://example.com/same.jpg"))
        assert self.top() == [{"name": "Anna", "sold": 1}, {"name": "Bea", "sold": 1}]

    def test_the_current_name_wins_over_a_former_one(self, sell, make_photo):
        image = "https://example.com/same.jpg"
        deleted = make_photo(name="Beach", url=image)
        sell(deleted, 4)
        deleted.delete()
        now_beach = make_photo(name="Other", url=image)
        sell(now_beach, 2)
        was_beach = make_photo(name="Temporary", url=image)
        was_beach.name = "Beach"
        was_beach.save()
        sell(was_beach)
        was_beach.name = "Coast"
        was_beach.save()
        now_beach.name = "Beach"
        now_beach.save()
        assert self.top() == [{"name": "Beach", "sold": 6}, {"name": "Coast", "sold": 1}]

    def test_repeats_are_added_up_before_choosing_the_top(self, sell, make_photo):
        for name in "ABCDE":
            sell(make_photo(name=name), 3)
        for number in range(4):
            photo = make_photo(name="Again", url="https://example.com/again.jpg")
            sell(photo)
            if number < 3:
                photo.delete()
        top = self.top()
        assert len(top) == 5
        assert top[0] == {"name": "Again", "sold": 4}

    def test_ties_ignore_the_case(self, sell, make_photo):
        for name in ("zebra", "Yak", "ant"):
            sell(make_photo(name=name))
        assert [photo["name"] for photo in self.top()] == ["ant", "Yak", "zebra"]

    def test_top_photos_after_renaming_and_deleting(self, make_order, make_photo):
        beach, forest = make_photo(name="Beach"), make_photo(name="Forest")

        def sell(beach_name):
            make_order(
                status="completed",
                created_at=NOW,
                items=[
                    {"photo": beach, "photo_name": beach_name, "quantity": 3},
                    {"photo": forest, "photo_name": "Forest"},
                ],
            )

        sell("Beach")
        Photo.objects.filter(pk=beach.pk).update(name="Coast")
        sell("Coast")
        forest.delete()
        assert order_stats(UTC)["top_photos"] == [{"name": "Coast", "sold": 6}, {"name": "Forest", "sold": 2}]
