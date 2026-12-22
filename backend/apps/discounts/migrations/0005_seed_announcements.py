from django.db import migrations

# The announcements that were written in the translation files of the frontend.
ANNOUNCEMENTS = [
    ('discounts', '**30% off** this month when you pay with Visa, Mastercard or American Express.', '**30% de descuento** este mes pagando con Visa, Mastercard o American Express.'),
    ('info', '**Free delivery** when you spend more than $30,000.', '**Envío gratis** en compras superiores a $30,000.'),
    ('partnership', 'Want to be featured on this page? [Contact us](/contact)', '¿Quieres aparecer en esta página? [Contáctanos](/contact)'),
]


def seed(apps, schema_editor):
    Announcement = apps.get_model("discounts", "Announcement")
    # The one written by an admin so far goes after these, as it was shown. An empty one is dropped.
    written = [(row.type, row.text, row.translation) for row in Announcement.objects.order_by("id") if row.text.strip()]
    Announcement.objects.all().delete()
    for type_, text, translation in [*ANNOUNCEMENTS, *written]:
        Announcement.objects.create(type=type_, text=text, translation=translation)


class Migration(migrations.Migration):
    dependencies = [("discounts", "0004_announcement_types")]

    operations = [migrations.RunPython(seed, migrations.RunPython.noop)]
