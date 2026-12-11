from django.db import migrations

# Some databases have a `users` table from before the model extended
# AbstractUser, with 0001_initial recorded as applied. This brings that table to
# the schema 0001_initial describes. On a database where 0001_initial really
# ran there is no `created_at` column and this does nothing.
LEGACY_REPAIR_SQL = [
    "ALTER TABLE users RENAME COLUMN created_at TO date_joined",
    "ALTER TABLE users ALTER COLUMN username TYPE varchar(150)",
    "ALTER TABLE users ADD COLUMN password varchar(128) NOT NULL DEFAULT ''",
    "ALTER TABLE users ADD COLUMN last_login timestamp with time zone NULL",
    "ALTER TABLE users ADD COLUMN is_superuser boolean NOT NULL DEFAULT false",
    "ALTER TABLE users ADD COLUMN first_name varchar(150) NOT NULL DEFAULT ''",
    "ALTER TABLE users ADD COLUMN last_name varchar(150) NOT NULL DEFAULT ''",
    "ALTER TABLE users ADD COLUMN is_staff boolean NOT NULL DEFAULT false",
    "ALTER TABLE users ADD COLUMN is_active boolean NOT NULL DEFAULT true",
    # 0001_initial has a non-unique email; 0003 adds the constraint and its index.
    "ALTER TABLE users DROP CONSTRAINT users_email_key",
    "DROP INDEX IF EXISTS users_email_0ea73cca_like",
    # Column defaults were only needed to fill existing rows.
    "ALTER TABLE users ALTER COLUMN password DROP DEFAULT",
    "ALTER TABLE users ALTER COLUMN is_superuser DROP DEFAULT",
    "ALTER TABLE users ALTER COLUMN first_name DROP DEFAULT",
    "ALTER TABLE users ALTER COLUMN last_name DROP DEFAULT",
    "ALTER TABLE users ALTER COLUMN is_staff DROP DEFAULT",
    "ALTER TABLE users ALTER COLUMN is_active DROP DEFAULT",
]


def repair_legacy_users_table(apps, schema_editor):
    connection = schema_editor.connection
    with connection.cursor() as cursor:
        columns = {
            column.name
            for column in connection.introspection.get_table_description(cursor, "users")
        }
        tables = set(connection.introspection.table_names(cursor))
    if "created_at" not in columns:
        return

    for statement in LEGACY_REPAIR_SQL:
        schema_editor.execute(statement)

    # The tables behind User.groups and User.user_permissions were never created.
    User = apps.get_model("users", "User")
    for name in ("groups", "user_permissions"):
        through = User._meta.get_field(name).remote_field.through
        if through._meta.db_table not in tables:
            schema_editor.create_model(through)


class Migration(migrations.Migration):

    dependencies = [
        ("users", "0001_initial"),
    ]

    operations = [
        migrations.RunPython(repair_legacy_users_table, migrations.RunPython.noop),
    ]
