# Photography Portfolio

Website for a photographer, with a React frontend and a Django REST API.

- **Visitors** can browse albums by event, read about the sessions, send a message through the contact form, and order photo prints without an account.
- **Registered users** can also save favorite photos, and their details are filled in when they order.
- **Admins** can manage users, albums and photos, and look up the orders received.

## Tech stack

| Part | Main tools |
|---|---|
| Frontend | React 19, TypeScript, Vite, Material UI, Tailwind CSS |
| Backend | Python, Django, Django REST Framework, Uvicorn |
| Database | PostgreSQL |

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
uv run uvicorn core.asgi:application --reload
```

**2. Frontend**, at http://localhost:5173

```bash
cd frontend
npm ci
npm run dev
```

Open http://localhost:5173 and log in with the account you created: `createsuperuser` gives it the admin role. The site starts empty, so add the first album and photos from the user menu in the header.

To send real emails, see [Environment variables](backend/README.md#environment-variables).

## Checking your changes

```bash
# In backend/
uv run python manage.py test apps.users.tests apps.photos.tests apps.contact.tests apps.orders.tests

# In frontend/
npm run lint
npm run build
```

## Before deploying

The current settings are for local development only. At a minimum, in `backend/core/settings.py`:

- Read `SECRET_KEY` and the database credentials from the environment, with new values.
- Set `DEBUG = False` and fill in `ALLOWED_HOSTS`.
- Replace `CORS_ALLOW_ALL_ORIGINS` with the list of allowed sites.

Also replace the sample reviews and rating in `frontend/src/pages/Testimonials.tsx`.

## License

See [LICENSE](LICENSE).
