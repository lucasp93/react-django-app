# Backend

REST API built with Django and Django REST Framework. Run every command below from this folder.

## Setup

You need Python 3.12 or newer, [uv](https://docs.astral.sh/uv/) and PostgreSQL.

1. Install the dependencies. This creates the virtual environment in `.venv`:

   ```bash
   uv sync
   ```

   Use `uv sync` and not `requirements.txt`, which is out of date.

2. Create the database:

   ```bash
   createdb -h localhost -U postgres apps_db
   ```

3. Set your PostgreSQL user, password and database name in `DATABASES`, in `core/settings.py`. Don't commit your password.

4. Create the tables and an admin account:

   ```bash
   uv run python manage.py migrate
   uv run python manage.py createsuperuser
   ```

5. Start the server at http://127.0.0.1:8000:

   ```bash
   uv run uvicorn core.asgi:application --reload
   ```

## Environment variables

They are optional for local development, and are read from `backend/.env`, which git ignores. Create the file to send real emails:

```dotenv
EMAIL_HOST=smtp.example.com
EMAIL_PORT=587
EMAIL_HOST_USER=your-smtp-username
EMAIL_HOST_PASSWORD=your-smtp-password
EMAIL_USE_TLS=true
EMAIL_USE_SSL=false
DEFAULT_FROM_EMAIL=sender@example.com
CONTACT_EMAIL=photographer@example.com
```

| Variable | Purpose |
|---|---|
| `EMAIL_HOST` | SMTP server. Without it, emails are printed in the backend terminal instead of sent. |
| `EMAIL_PORT`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD` | SMTP connection. The port is 587 by default. |
| `EMAIL_USE_TLS`, `EMAIL_USE_SSL` | Set to `true` the one your provider uses, never both. |
| `DEFAULT_FROM_EMAIL` | Sender address. Most providers require it to be verified. |
| `CONTACT_EMAIL` | Inbox that receives the contact form. Without it, the form answers that it is not available. |
| `CELERY_BROKER_URL`, `CELERY_RESULT_BACKEND` | Redis addresses for Celery. There are no background tasks yet, so Redis is not needed. |

Restart the server after changing `.env`. The database and `SECRET_KEY` are not read from it: they are set in `core/settings.py`.

## Structure

```
core/            Settings, main URLs, ASGI and WSGI
apps/users/      Accounts, login, roles and permissions
apps/albums/     Albums, grouped by event
apps/photos/     Photos and favorites
apps/contact/    Contact form email
apps/orders/     Print orders, prices and confirmation email
```

Print sizes and prices are in `apps/orders/pricing.py`.

## Authentication and roles

`POST /api/auth/login/` takes an `identifier` (username or email) and a `password`, and returns a token. Send it in every request that needs an account:

```
Authorization: Token <token>
```

Tokens last 7 days (`AUTH_TOKEN_TTL`). Logging in again replaces the previous token, so each user has one session at a time.

Only the `admin` role gives access to admin features, including Django's own site at `/admin/`. Don't set `is_staff` or `is_superuser` by hand: change the role instead. New accounts always get the `user` role. The `editor` role has no extra permissions yet.

## API

| Endpoint | Methods | Who |
|---|---|---|
| `/api/auth/register/`, `/api/auth/login/` | POST | Anyone |
| `/api/auth/logout/` | POST | Logged in |
| `/api/users/me/` | GET | Logged in |
| `/api/users/`, `/api/users/<id>/` | GET, POST, PUT, PATCH, DELETE | Admin |
| `/api/albums/`, `/api/albums/<id>/` | GET | Anyone |
| | POST, PUT, PATCH, DELETE | Admin |
| `/api/photos/`, `/api/photos/<id>/` | GET | Anyone |
| | POST, PUT, PATCH, DELETE | Admin |
| `/api/photos/favorites/` | GET | Logged in |
| `/api/photos/<id>/favorite/` | PUT, DELETE | Logged in |
| `/api/contact/` | POST, up to 10 per hour | Anyone |
| `/api/orders/sizes/` | GET | Anyone |
| `/api/orders/` | POST, up to 20 per hour | Anyone |
| `/api/orders/`, `/api/orders/<id>/` | GET | Admin |

Filters:

- Albums: `?event=wedding`, `birthday` or `family`
- Photos: `?album_id=1`
- Orders: `?number=ORD-1`, `first_name`, `last_name` and `email`

## Tests

```bash
uv run python manage.py test apps.users.tests apps.photos.tests apps.contact.tests apps.orders.tests
```

Name the test modules as above: `manage.py test` alone fails to import them. The tests use a temporary database, so the PostgreSQL user must be allowed to create databases. They never send real emails.

## After changing a model

```bash
uv run python manage.py makemigrations
uv run python manage.py migrate
```

Commit the new migration files.
