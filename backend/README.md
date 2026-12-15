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

3. Set your PostgreSQL user, password and database name in `DATABASES`, in `core/settings.py`. Don't commit your password. The `POSTGRES_*` variables of a `.env` file have no effect.

4. Create the tables and an admin account, with an email that you can read:

   ```bash
   uv run python manage.py migrate
   uv run python manage.py createsuperuser
   ```

5. Start the server at http://127.0.0.1:8000:

   ```bash
   uv run uvicorn core.asgi:application --reload --no-proxy-headers
   ```

   Keep `--no-proxy-headers`: see [Client addresses](#client-addresses).

## Environment variables

They are optional for local development, and are read from `backend/.env`, which git ignores. Create it from the example, which doesn't replace one you already have:

```bash
cp -n .env.example .env
```

To send real emails, fill in the SMTP values in `.env`. Never put real values in `.env.example`: git tracks it.

| Variable | Purpose |
|---|---|
| `EMAIL_HOST` | SMTP server. Without it, emails are printed in the backend terminal instead of sent, with links that can be clicked or copied. Invisible characters are shown escaped, such as `\x1b`. |
| `EMAIL_PORT`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD` | SMTP connection. The port is 587 by default. |
| `EMAIL_USE_TLS`, `EMAIL_USE_SSL` | Set to `true` the one your provider uses, never both. |
| `DEFAULT_FROM_EMAIL` | Sender address. Most providers require it to be verified. |
| `FRONTEND_URL` | Address of the website, for the link that changes a password. `http://localhost:5173` by default. Change it if Vite uses another port, and in production use the public HTTPS address. |
| `CONTACT_EMAIL` | Inbox that receives the contact form. Without it, the form answers that it is not available. |
| `CELERY_BROKER_URL`, `CELERY_RESULT_BACKEND` | Redis addresses for Celery. There are no background tasks yet, so Redis is not needed. |

Restart the server after changing `.env`, as `--reload` doesn't notice it. Only the variables above are read. Others, such as `POSTGRES_*`, `SECRET_KEY` and `DEBUG`, have no effect: those values are set in `core/settings.py`. `core/.env` isn't read either.

## Structure

```
core/            Settings, main URLs, email in the terminal, ASGI and WSGI
apps/users/      Accounts, roles, sessions, login lockout and password changes
apps/albums/     Albums, grouped by event
apps/photos/     Photos and favorites
apps/contact/    Contact form email
apps/orders/     Print orders, prices, confirmation email and statistics
conftest.py      Fixtures shared by the tests
```

Print sizes and prices are in `apps/orders/pricing.py`.

## Authentication and roles

`POST /api/auth/login/` takes an `identifier` (username or email) and a `password`, and returns a token. Send it in every request that needs an account:

```
Authorization: Token <token>
```

Usernames are case-sensitive and emails are not.

### Sessions

A session closes:

- after **30 minutes without activity** (`AUTH_IDLE_TIMEOUT`). Every request with the token counts as activity. If you change it, also change `IDLE_TIMEOUT_MS` in `frontend/src/auth/inactivity.ts`.
- **7 days after the login** (`AUTH_TOKEN_TTL`), however active it is.

Django's `/admin/` site has the same inactivity limit, but not the 7-day one. Changing a password closes that user's sessions. Logging in again replaces the previous token, so each user has one session at a time. The token's `created` field holds the last activity, and the user's `last_login` the start of the session.

### Login errors and lockout

| Case | Status | Message |
|---|---|---|
| No account with that email or username | 400 | No account exists with this email. *(or username)* |
| Wrong password | 400 | Incorrect password. |
| Disabled account | 400 | Invalid username/email or password. |
| Fifth wrong password, and any try while locked | 429 | Too many failed attempts. Try again in 15 minutes. *(counts down)* |

After **5 wrong passwords in a row**, that account can't log in for **15 minutes** (`AUTH_MAX_FAILED_LOGINS`, `AUTH_LOCKOUT`), not even with the right password. Login then answers 429, with the wait in `Retry-After`. Three fields of the `users` table keep it:

| Field | Meaning |
|---|---|
| `login_attempts` | Wrong passwords in a row, however far apart |
| `is_lockout` | Whether the account is locked |
| `lockout_until` | When the lockout ends |

- The username and the email of an account share the count, as do the API and `/admin/`, from any address.
- A successful login clears the three fields. When the 15 minutes are over, the next login attempt on any existing account clears them before checking the password. Until then they keep their values in the table, as there is no scheduled task.
- Sessions that are already open keep working.
- To unlock sooner, the user can [change the password](#changing-a-password) by email, or an admin can set them a new one in the Users page. To unlock everyone:

  ```bash
  uv run python manage.py shell -c "from apps.users import lockout, models; models.User.objects.update(**lockout.CLEARED)"
  ```

Login tells when no account has the email or username that was typed, and when the password is incorrect. So anyone can find out whether an email is registered, as they also can by signing up with it.

### Accounts and roles

A new username can only contain `@` if it is the same as the account's email. A password can't be too similar to the username, name or email.

Only the `admin` role gives access to admin features, including Django's own site at `/admin/`. Don't set `is_staff` or `is_superuser` by hand: change the role instead. New accounts always get the `user` role. The `editor` role has no extra permissions yet.

## Changing a password

The same flow serves forgotten passwords and changes by choice:

1. `POST /api/auth/password-reset/` with the `email` sends a link to the saved address of that account. An email without an account is a 400 that says so, as is a disabled account. If the email can't be sent, it answers 502.
2. The link opens `/reset-password/confirm#uid=...&token=...` on the website. The secret is after the `#`, so that it doesn't get into server logs.
3. `POST /api/auth/password-reset/confirm/` with the `uid`, `token` and new `password` saves it, closes every session of that user and ends their lockout.

Only the emails of accounts count (`users.email`). The one typed at checkout is saved in the order alone (`orders.email`): it doesn't create or change an account, and must never be used to reset one, because anyone can type any email there.

Without SMTP, the email with the link is printed in the backend terminal.

A link works once, for 60 minutes (`PASSWORD_RESET_TIMEOUT`). It also stops working if the user logs in or their email changes. No table is needed.

Each address can make 10 requests per hour, and each account receives up to 5 emails per hour, counting the ones that failed.

## API

| Endpoint | Methods | Who |
|---|---|---|
| `/api/auth/register/`, `/api/auth/login/` | POST | Anyone |
| `/api/auth/password-reset/` | POST, up to 10 per hour from each address | Anyone |
| `/api/auth/password-reset/confirm/` | POST | Anyone with the emailed link |
| `/api/auth/logout/` | POST | Logged in |
| `/api/users/me/` | GET | Logged in |
| `/api/users/`, `/api/users/<id>/` | GET, POST, PUT, PATCH, DELETE | Admin |
| `/api/albums/`, `/api/albums/<id>/` | GET | Anyone |
| | POST, PUT, PATCH, DELETE | Admin |
| `/api/photos/`, `/api/photos/<id>/` | GET | Anyone |
| | POST, PUT, PATCH, DELETE | Admin |
| `/api/photos/favorites/` | GET | Logged in |
| `/api/photos/<id>/favorite/` | PUT, DELETE | Logged in |
| `/api/contact/` | POST, up to 10 per hour from each address | Anyone |
| `/api/orders/sizes/` | GET | Anyone |
| `/api/orders/` | POST, up to 20 per hour from each address | Anyone |
| `/api/orders/mine/` | GET, own orders | Logged in |
| `/api/orders/`, `/api/orders/<id>/` | GET | Admin |
| `/api/orders/<id>/` | PATCH, only the `status` | Admin |
| `/api/orders/stats/` | GET | Admin |

Filters:

- Users: `?username=`, `email`, `role` and `last_login` are exact, `search` looks for part of a username or email, and `ordering` takes `username` or `date_joined`
- Albums: `?event=wedding`, `birthday` or `family`
- Photos: `?album_id=1`, `?featured=true` or `false`. Invalid values are a 400.
- Orders: `?number=ORD-1`, `first_name`, `last_name` and `email`
- Order statistics: `?year=2026`, optionally with `month=12`, and `tz`, such as `Europe/Madrid`

Orders are `pending`, `completed` or `cancelled`. Only completed orders are counted as sales.

The top photos list each photo once. A deleted photo is recognized by its image URL, so deleted photos with the same URL count as one, and one uploaded again with the same name and URL is added to the new one. A deleted photo is marked as deleted if another one in the list has the same name.

## Client addresses

The rate limits identify clients, logged in or not, by the address of their connection (`NUM_PROXIES = 0`), because anyone can write an `X-Forwarded-For` header.

Uvicorn, by default, replaces that address with the header's on connections from `127.0.0.1`, so run it with `--no-proxy-headers` unless a reverse proxy is in front. With one:

- The proxy must set or append the real address, as nginx does with `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`.
- Run Uvicorn without `--no-proxy-headers`, and with `--forwarded-allow-ips` set to the proxy's address. Never set it to `*`.
- Leave `NUM_PROXIES` at 0: Uvicorn already gives Django the real address.

The counts of the rate limits are in the memory of the process, so restarting the server clears them. Sessions and lockouts are in the database.

## Tests

```bash
uv run pytest                                   # All of them
uv run pytest apps/orders                       # One app
uv run pytest apps/orders/tests/test_views.py   # One file
```

Use pytest and not `manage.py test`, which can't run them. They need PostgreSQL running and use a temporary database, `test_apps_db`, so the PostgreSQL user must be allowed to create databases. They replace the email addresses and `FRONTEND_URL` of `.env` with test values, and never send real emails.

Each app has its tests in `apps/<name>/tests/`: `test_models.py`, `test_serializers.py`, `test_urls.py` and `test_views.py`, plus files for features such as the lockout, the password reset and the statistics. `contact` has no models. Shared fixtures are in `conftest.py`.

No test is marked as a known bug now. To record one, mark its test with `@pytest.mark.xfail`: it is reported as `xfailed`, and once the bug is fixed it fails as `XPASS(strict)` until you remove the marker.

## After changing a model

```bash
uv run python manage.py makemigrations
uv run python manage.py migrate
```

Commit the new migration files.
