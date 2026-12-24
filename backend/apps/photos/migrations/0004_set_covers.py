from django.db import migrations


def set_covers(apps, schema_editor):
    """Keeps what the site showed for each album: its first featured photo, or else its first one."""
    Photo = apps.get_model("photos", "Photo")
    covers = Photo.objects.order_by("album_id", "-featured", "id").distinct("album_id")
    Photo.objects.filter(pk__in=list(covers.values_list("pk", flat=True))).update(cover=True)


class Migration(migrations.Migration):
    dependencies = [("photos", "0003_photo_cover")]

    operations = [migrations.RunPython(set_covers, migrations.RunPython.noop)]
