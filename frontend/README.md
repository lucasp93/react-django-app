# Frontend

React application built with TypeScript and Vite. Run every command below from this folder.

## Setup

You need Node.js 22.13+ or 24+, with npm.

```bash
npm ci
npm run dev
```

Open http://localhost:5173. Use `localhost`, because `127.0.0.1` may not work.

The [backend](../backend/README.md) must be running too. Vite forwards every request that starts with `/api` to `http://127.0.0.1:8000`; to use another address, change `server.proxy` in `vite.config.js`. The frontend needs no environment variables.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Starts the development server, with live reload |
| `npm run build` | Checks the types and builds the site in `dist/` |
| `npm run lint` | Checks the code with ESLint |
| `npm run preview` | Serves the built site, to check it locally |

There are no automated frontend tests yet, and `npm test` doesn't work because Jest is not installed.

## Structure

```
src/pages/        One component per page. Home.tsx defines the routes.
src/components/   Header, footer, galleries and photo cards
src/admin/        Form and table shared by the admin pages
src/auth/         Session, API requests and protected routes
src/cart/         Cart, size selection and order form
src/interfaces/   Shared TypeScript types
```

## Pages

| Path | Who |
|---|---|
| `/`, `/portfolio/:event`, `/albums`, `/albums/:album_id` | Anyone |
| `/info/experiences`, `/info/testimonials`, `/contact` | Anyone |
| `/checkout`, `/login`, `/register` | Anyone |
| `/favorites` | Logged in |
| `/admin/users`, `/admin/albums`, `/admin/photos`, `/admin/orders` | Admin |
| `/albums/new`, `/albums/:album_id/photos/new` | Admin |

## Conventions

- **API requests:** use `apiFetch` from `src/auth/api.ts` when the response depends on the user. It sends the session token and logs out when the token expires.
- **New admin page:** define its fields and columns in `src/admin/resources.ts` and render `AdminResourcePage`. Put the route inside `RequireAdmin`.
- **Styles:** Material UI provides the components, and Tailwind handles layout, spacing and colors. Tailwind classes override Material UI's styles, so use `className` instead of `sx`.
- **Browser storage:** the session token and the cart are kept in `localStorage`.

## Content to edit

| What | Where |
|---|---|
| Testimonials and rating (sample data) | `src/pages/Testimonials.tsx` |
| Response time on the contact page | `src/pages/Contact.tsx` |
| Session description | `src/pages/Experiences.tsx` |
| Home page carousel photos | `src/components/PhotoGallery.tsx` |
| Print prices | `apps/orders/pricing.py`, in the backend |
