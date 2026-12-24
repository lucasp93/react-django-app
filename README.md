# Photography Portfolio

Website for a photographer, with a React frontend and a Django REST API.

- **Visitors** can browse albums by event, read about the sessions, send a message through the contact form, and order photo prints without an account.
- **Registered users** can also save favorite photos and see the orders they made, and their details are filled in when they order.
- **Admins** can manage users, albums and photos, choose the photos of the home page carousel and the cover of each album, look up the orders received and update their status, and see order and sales statistics. They can also create discount codes with an optional expiration date, email them to users, and write the announcements of the home page in English and Spanish.

Anyone with an account can change a forgotten or known password through a link sent by email. Sessions close after 30 minutes without activity, and 5 wrong passwords in a row lock an account for 15 minutes.

## Tech stack

| Part | Main tools |
|---|---|
| Frontend | React 19, TypeScript, Vite, Material UI, Tailwind CSS |
| Backend | Python, Django, Django REST Framework, Uvicorn |
| API documentation | drf-spectacular (OpenAPI, Swagger UI, ReDoc) |
| Database | PostgreSQL |
| Tests | pytest, Jest, Testing Library |

## Structure

```
backend/    Django API          → backend/README.md
frontend/   React application   → frontend/README.md
```

## Requirements

- Python 3.12 or newer, and [uv](https://docs.astral.sh/uv/)
- Node.js 22.13+ or 24+, with npm
- PostgreSQL, running locally

## Quick start

You need two terminals. Each README explains its steps in more detail.

**1. Backend**, at http://127.0.0.1:8000

Create the database, and set your own PostgreSQL user and password in `DATABASES`, in `backend/core/settings.py`. Then:

```bash
createdb -h localhost -U postgres apps_db
cd backend
uv sync
uv run python manage.py migrate
uv run python manage.py createsuperuser
uv run uvicorn core.asgi:application --reload --no-proxy-headers
```

The API documentation is at http://127.0.0.1:8000/api/docs/ (Swagger UI), [/api/redoc/](http://127.0.0.1:8000/api/redoc/) and [/api/schema/](http://127.0.0.1:8000/api/schema/). See [API documentation](backend/README.md#api-documentation).

**2. Frontend**, at http://localhost:5173

```bash
cd frontend
npm ci
npm run dev
```

Give `createsuperuser` an email that you can read: it is where the link to change that password is sent.

Open http://localhost:5173 and log in with the account you created: `createsuperuser` gives it the admin role. The site starts empty, so add the first album and photos from the user menu in the header.

Without SMTP, emails, including the links to change a password, are printed in the backend terminal. To send real emails, see [Environment variables](backend/README.md#environment-variables).

## After pulling changes

```bash
# In backend/
uv sync
uv run python manage.py migrate

# In frontend/
npm ci
```

Don't skip `migrate`: login fails while a column of the `users` table is missing.

## Checking your changes

```bash
# In backend/
uv run pytest

# In frontend/
npm test
npm run test:types
npm run lint
npm run build
```

## Before deploying

The current settings are for local development only. At a minimum, in `backend/core/settings.py`:

- Read `SECRET_KEY` and the database credentials from the environment, with new values.
- Set `DEBUG = False` and fill in `ALLOWED_HOSTS`.
- Replace `CORS_ALLOW_ALL_ORIGINS` with the list of allowed sites.
- Decide whether the API documentation stays public: it lists every endpoint, the admin ones too. To limit it, set `SERVE_PERMISSIONS` and `SERVE_AUTHENTICATION` in `SPECTACULAR_SETTINGS`, or remove its routes from `core/urls.py`.
- With several worker processes, set up a shared cache in `CACHES`: the rate limits are counted in the memory of each process.

Also:

- Set `FRONTEND_URL` to the public HTTPS address and configure SMTP, or the links to change a password won't work. Without SMTP they would also be printed in the server's log, where whoever reads it could use them.
- Serve the website and `/api` from the same address, as Vite's proxy is only for development. Answer the other paths, such as `/reset-password/confirm`, with `index.html`.
- Behind a reverse proxy, set up [client addresses](backend/README.md#client-addresses), or all visitors will share one rate limit.
- Run `uv run python manage.py migrate` on the production database.

Also replace the sample reviews in `frontend/src/locale/*/translation.json` and their rating in `frontend/src/constants/app.constant.ts`, the About Me text in the translation files, and, in `/admin/settings`, the About Me photo and the sample contact details.

## License

See [LICENSE](LICENSE).
