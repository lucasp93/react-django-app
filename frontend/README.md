# Frontend

React application built with TypeScript and Vite. Run every command below from this folder.

## Setup

You need Node.js 22.13+ or 24+, with npm.

```bash
npm ci
npm run dev
```

Open http://localhost:5173. Use `localhost`, because `127.0.0.1` may not work.

The [backend](../backend/README.md) must be running too. Vite forwards every request that starts with `/api` to `http://127.0.0.1:8000`; to use another address, change `target` in `server.proxy` of `vite.config.js`, and keep its `configure`: it stops clients from faking their address to avoid the rate limits. The frontend needs no environment variables.

If Vite starts on another port, set that address as `FRONTEND_URL` in `backend/.env`, or the links to change a password will open the wrong one.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Starts the development server, with live reload |
| `npm run build` | Checks the types and builds the site in `dist/` |
| `npm run lint` | Checks the code with ESLint |
| `npm run preview` | Serves the built site, to check it locally |
| `npm test` | Runs the tests |
| `npm run test:watch` | Runs the tests again after each change |
| `npm run test:coverage` | Runs the tests and reports their coverage |
| `npm run test:types` | Checks the types of the tests, which Jest doesn't |

## Tests

Each file with code has its test next to it: `AlbumCreate.tsx` is tested by `AlbumCreate.test.tsx`. The tests of `.ts` files also end in `.test.tsx`, as Jest ignores `.test.ts`: `api.ts` is tested by `api.test.tsx`. The tests use Jest and Testing Library, and don't need the backend. Shared helpers are in `test/`:

- `mockApi()` declares the responses of the backend. A request that was not declared fails the test.
- `renderApp()` renders a component with a router, a session and a cart.
- `fixtures.ts` has sample users, albums, photos and orders.
- A React warning, or any other `console.error` or `console.warn`, fails the test.

No test is marked as a known bug now. To record one, use `it.failing`: Jest counts it as passed, and once the bug is gone it fails until you change it to `it`.

## Structure

```
src/pages/        One component per page. Home.tsx defines the routes.
src/components/   Header, footer, galleries, photo cards, orders table and password field
src/admin/        Form and table shared by the admin pages
src/auth/         Session, inactivity, API requests and protected routes
src/cart/         Cart, size selection and order form
src/interfaces/   Shared TypeScript types
test/             Setup and helpers of the tests
```

## Pages

| Path | Who |
|---|---|
| `/`, `/portfolio/:event`, `/albums`, `/albums/:album_id` | Anyone |
| `/about-me`, `/info/experiences`, `/info/testimonials`, `/contact` | Anyone |
| `/checkout`, `/login`, `/register` | Anyone |
| `/reset-password` | Anyone, to ask for the link that changes a password |
| `/reset-password/confirm` | Anyone with that link, to choose the new password |
| `/favorites`, `/orders` | Logged in |
| `/admin/users`, `/admin/albums`, `/admin/photos`, `/admin/orders`, `/admin/statistics` | Admin |
| `/albums/new`, `/albums/:album_id/photos/new` | Admin |

The way to `/reset-password` is "Forgot or change your password?" in the login page. The user menu has no option for it, so users who are logged in log out first. After choosing the new password, they go to the login.

## Conventions

- **API requests:** use `apiFetch` from `src/auth/api.ts` when the response depends on the user. It sends the session token and logs out when the token expires. The public forms, such as login, sign-up and password reset, use `fetch`, so that an expired token doesn't get in their way.
- **New admin page:** define its fields and columns in `src/admin/resources.ts` and render `AdminResourcePage`. Put the route inside `RequireAdmin`.
- **Passwords:** use `PasswordField` from `src/components/PasswordField.tsx`, which has the button to show what was typed.
- **Styles:** Material UI provides the components, and Tailwind handles layout, spacing and colors. Tailwind classes override Material UI's styles, so use `className` instead of `sx`.
- **Sessions:** they close after 30 minutes without using the mouse, keyboard or touch screen, counting every open tab (`src/auth/inactivity.ts`). While the user is active, the app tells the backend at most every 30 seconds. A component that keeps personal details on screen should hide them on `SESSION_IDLE_EVENT`, as `Checkout` does. To change the time, also change `AUTH_IDLE_TIMEOUT` in the backend.
- **Browser storage:** the session token, the time of the last activity and the cart are kept in `localStorage`.

## Content to edit

| What | Where |
|---|---|
| Testimonials and rating (sample data) | `src/pages/Testimonials.tsx` |
| Response time on the contact page | `src/pages/Contact.tsx` |
| Session description | `src/pages/Experiences.tsx` |
| Home page carousel photos | The admin Photos page: mark them as Featured |
| About Me photo and text (sample data) | `src/pages/AboutMe.tsx` |
| Print prices | `apps/orders/pricing.py`, in the backend |
