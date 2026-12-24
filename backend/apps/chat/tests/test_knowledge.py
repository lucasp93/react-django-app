from apps.app_settings.models import AppSettings
from apps.chat.knowledge import build_system_instruction, escape_markdown


def test_escapes_what_would_break_a_link_or_table():
    assert escape_markdown("A [b] | *c*") == r"A \[b\] \| \*c\*"


def test_lists_prices_contact_pages_albums_and_photos(db, settings, make_album, make_photo):
    AppSettings.objects.update_or_create(
        pk=1, defaults={"contact_phone": "+1 555 000", "contact_address": "1 Main St"}
    )
    album = make_album(name="Beach [Day]", event="wedding")
    make_photo(name="Sunset", album=album, featured=True)
    text = build_system_instruction()
    assert "- 4x6 in: $3.00" in text
    assert "- Phone: +1 555 000" in text
    assert "- Email: hello@example.com" in text
    assert "- Studio: 1 Main St" in text
    assert "[Contact](/contact)" in text
    assert f"[Beach \\[Day\\]](/albums/{album.id}) (event: wedding)" in text
    assert f"[Sunset](/albums/{album.id}) (in album Beach" in text


def test_has_no_user_or_database_data(db, make_user):
    user = make_user("admin", email="secret-admin@example.com")
    text = build_system_instruction()
    assert user.username not in text
    assert user.email not in text
    assert "apps_db" not in text


def test_limits_the_photos(db, settings, make_photo):
    settings.CHATBOT_MAX_PHOTOS = 1
    make_photo(name="First")
    make_photo(name="Second")
    assert build_system_instruction().count("(in album") == 1



def test_lists_the_social_networks_as_links(db, settings):
    AppSettings.objects.update_or_create(
        pk=1, defaults={"instagram_url": "https://www.instagram.com/studio", "twitter_url": ""}
    )
    text = build_system_instruction()
    assert "- Instagram: [Instagram](https://www.instagram.com/studio)" in text
    assert "Twitter" not in text
