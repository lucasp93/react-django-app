from django.db import migrations


def create_settings(apps, schema_editor):
    """The row with the defaults of the model, so that the table shows the values in use."""
    apps.get_model("app_settings", "AppSettings").objects.get_or_create(pk=1)


class Migration(migrations.Migration):
    dependencies = [("app_settings", "0001_initial")]

    operations = [migrations.RunPython(create_settings, migrations.RunPython.noop)]
