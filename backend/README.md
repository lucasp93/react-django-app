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

   The API documentation is then at http://127.0.0.1:8000/api/docs/.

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
| `GEMINI_API_KEY` | API key of the chatbot. Without it, `POST /api/chat/` answers 503. |
| `CHATBOT_MODELS` | Comma separated list of models, tried in order: if one fails for good (discontinued, overloaded), the next answers. Default `gemini-2.5-flash,gemini-2.0-flash`; check that they are still offered. |
| `CHATBOT_RETRY_ATTEMPTS`, `CHATBOT_RETRY_INITIAL_DELAY`, `CHATBOT_RETRY_MAX_DELAY`, `CHATBOT_RETRY_EXP_BASE`, `CHATBOT_RETRY_JITTER` | Retries of each model, as the SDK's `HttpRetryOptions` (3 tries, 1 s growing by 2, up to 8 s). |
| `CHATBOT_RETRYABLE_STATUS_CODES` | HTTP statuses that are retried, and that move on to the next model when they persist. Default `404,429,500,502,503,504`. |
| `CHATBOT_TIMEOUT_MS`, `CHATBOT_TEMPERATURE`, `CHATBOT_MAX_OUTPUT_TOKENS`, `CHATBOT_MAX_PHOTOS` | Request timeout, creativity, reply length, and how many photos the chatbot knows by name. |
| `CELERY_BROKER_URL`, `CELERY_RESULT_BACKEND` | Redis addresses for Celery. There are no background tasks yet, so Redis is not needed. |

Restart the server after changing `.env`, as `--reload` doesn't notice it. Only the variables above are read. Others, such as `POSTGRES_*`, `SECRET_KEY` and `DEBUG`, have no effect: those values are set in `core/settings.py`. `core/.env` isn't read either.

## Structure

```
core/            Settings, main URLs, email in the terminal, ASGI and WSGI
apps/users/      Accounts, roles, sessions, login lockout and password changes
apps/albums/     Albums, grouped by event
apps/photos/     Photos and favorites
apps/contact/    Contact form email
apps/chat/       Chatbot: `POST /api/chat/`, with Gemini through google-genai
apps/app_settings/  Settings that admins change in the website
apps/discounts/  Discount codes (random codes, uses, emails, expiration) and announcements
apps/orders/     Print orders, prices, confirmation email and statistics
apps/schema.py   Common parts of the API documentation
apps/tests/      Tests of the API documentation
conftest.py      Fixtures shared by the tests
```

Print sizes and prices are in `apps/orders/pricing.py`.

## API documentation

Generated from the code with [drf-spectacular](https://drf-spectacular.readthedocs.io/), installed by `uv sync`. With the server running:

| Address | Shows |
|---|---|
| http://127.0.0.1:8000/api/docs/ | Swagger UI, to read and try the endpoints |
| http://127.0.0.1:8000/api/redoc/ | ReDoc, to read them |
| http://127.0.0.1:8000/api/schema/ | The OpenAPI schema, in YAML (`?format=json` for JSON) |

To try the endpoints that need an account in Swagger UI:

1. Run `POST /api/auth/login/` and copy the `token` of the response.
2. Press **Authorize** and enter `Token <token>`, with the word `Token` and the space.

The browser remembers it, but the [session](#sessions) still expires: then log in again. Requests made from these pages are real: they change the database and send emails.

The pages of Swagger UI and ReDoc load their scripts from a CDN, so they need an internet connection. They are public, without a login.

### Keeping it up to date

Fields, types, choices and filters come from the serializers, models and filter classes, so changes to those appear by themselves. The rest is written by hand, and has to change with the code:

| What | Where |
|---|---|
| Summary, description, parameters, request and responses of each endpoint | `@extend_schema` and `@extend_schema_view` in `apps/<name>/views.py` |
| Responses that no serializer produces, such as the login and the statistics | `apps/<name>/schema.py` |
| Common errors | `apps/schema.py` |
| Title, description and general options | `SPECTACULAR_SETTINGS` in `core/settings.py` |

A new endpoint appears by itself, but give it an `@extend_schema` with its own `summary` and `description`: the tests require both. After a change, check the schema:

```bash
uv run python manage.py spectacular --validate --fail-on-warn --file /dev/null
```

`uv run pytest` checks it too, in `apps/tests/test_schema.py`. Neither notices a description or response written by hand that no longer matches the code.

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

The details of each request and response are in the [API documentation](#api-documentation).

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


## Chatbot

`POST /api/chat/` takes `{"messages": [{"role": "user" | "assistant", "content": "..."}]}` (up to 20 messages of 1000 characters, the last one from the user) and returns `{"reply": "<Markdown>"}`. Nothing is stored: the website sends the whole conversation each time. It is public and limited to 60 requests an hour per address (`chat` in `DEFAULT_THROTTLE_RATES`).

The model is told only public data (`apps/chat/knowledge.py`): prices, contact details, pages, and the names of albums and photos with their links. It gets no accounts, orders, roles or settings, and its instructions forbid talking about how the site works. Failures answer a generic message; the cause is only in the log.


## Featured photos and album covers

A photo has two independent flags:

- `featured`: it is in the carousel of the home page, which shows the featured photos added most recently (10 by default, see [Settings](#settings)). Admins choose them in `/admin/featured` on the website, or in the Photos page.
- `cover`: it is the picture of its album, also used in the testimonials. An album with photos has exactly one:
  - The first photo added to an album becomes its cover.
  - Setting `cover` on another photo replaces it. The current cover can't be unset on its own.
  - If the cover is deleted or moved to another album, the oldest photo left takes its place. A moved cover doesn't replace the one of the album it goes to.

After pulling this change, run `uv run python manage.py migrate`. It gives each existing album the cover that the website was already showing: its first featured photo, or else its first photo.

## Settings

Admins change these in `/admin/settings` on the website, without a deployment. They are saved in the `app_settings` table, which has one row.

| Tab | Settings |
|---|---|
| Orders | Maximum quantity of a photo, maximum discount codes created at once, currency symbol, colors of the order statuses |
| Albums | Maximum photos in the home carousel, album types (identifier and name in English and Spanish) |
| Users | Roles (identifier and names), photo of the About Me page |
| Contact | Public phone, email and address, shown on the website and by the chatbot; Instagram, Twitter and LinkedIn links of the footer and the chatbot (an empty one is hidden) |

`GET /api/settings/` is public, as the website needs the values; only admins can `PATCH` it.

- An album type or role that is in use can't be removed: its trash icon is disabled (`GET /api/settings/usage/` counts them, for admins). Removing one that isn't asks for confirmation and saves at once. The `admin` and `user` roles can't be removed at all, and new roles have no extra permissions.
- The order statuses can't be added or removed, as sales and statistics depend on them.
- The currency symbol only changes how amounts are shown: prices are not converted.
- The public email is not the inbox of the contact form, which is still `CONTACT_EMAIL` in `.env`.
- `CONTACT_PHONE`, `CONTACT_ADDRESS` and the `SOCIAL_*_URL` variables of `.env` are no longer read.

After pulling this change, run `uv run python manage.py migrate`. It creates the table with the sample values, so **enter your real contact details** afterwards.

## Discount codes

Admins manage them at `/api/discount-codes/` (list with filters `code`, `status`, `username`, `percentage` and `order`; create, edit and delete). Creating takes a `percentage`, `max_uses` (1 for one person, more for a community code) and an optional `quantity`; the names are random (`XXXX-XXXX`) and cannot be chosen.

`POST /api/discount-codes/validate/` is public and only checks a code, so the checkout can show the discount: it uses nothing up. The code is used up when the order is placed (`discount_code` in `POST /api/orders/`): one use is taken in the same transaction as the order, and at zero uses the code is `used`. An order keeps the code, percentage and amount it got, so editing or deleting a code never changes past orders. The username and order of a code are those of its latest use; a use without an account is shown as a guest.

Codes can also be emailed to users from the admin page: `GET /api/discount-codes/recipients/` lists the enabled accounts that are not admins, and `POST /api/discount-codes/send/` takes `users` (their ids), `message`, `percentage` and `expires_on`, and emails each one a single-use code of their own. A code whose email fails is deleted. The emails are sent during the request, so many recipients make it slow.

Creating a code also takes an optional `expires_on`. A code with an `expires_on` date works until the end of that day (UTC); afterwards its status is `used` and orders cannot take it. Codes without a date never expire.

After pulling this change, run `uv run python manage.py migrate`.

## Announcements

The bar of the home page rotates through the announcements in the `announcements` table (app `discounts`). `GET /api/announcements/` is public; admins create, change and delete them at the same address. Each has a `type` (`discounts`, `info` or `partnership`), a `text` in English and an optional `translation` in Spanish, both up to 200 characters of Markdown (bold, italics, links). Visitors browsing in Spanish see the translation, or the English text if there is none. Each can be `enabled` or disabled (`PATCH`): visitors only get the enabled ones, and `?enabled=true` gives the same list to an admin, which is what the bar asks for. An announcement stays until an admin disables or removes it, even if a code it mentions expires.

The migration creates the three announcements that the site used to keep in the frontend translation files.
