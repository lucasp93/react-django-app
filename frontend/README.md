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
src/interfaces/   Interfaces.tsx: every interface and type of the app, including component props
src/constants/    app.constant.ts: every constant of the app, such as storage keys, menus and sample data
src/locale/       Translations: en/translation.json and es/translation.json
src/i18n.ts       Sets up i18next with the settings and the translations
project.inlang/   settings.json: languages offered, default language and where the translations are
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
| `/admin/users`, `/admin/albums`, `/admin/photos`, `/admin/featured`, `/admin/orders`, `/admin/discounts`, `/admin/announcements`, `/admin/statistics`, `/admin/settings` | Admin |
| `/albums/new`, `/albums/:album_id/photos/new` | Admin |

The way to `/reset-password` is "Forgot or change your password?" in the login page. The user menu has no option for it, so users who are logged in log out first. After choosing the new password, they go to the login.

## Conventions

- **API requests:** use `apiFetch` from `src/auth/api.ts` when the response depends on the user. It sends the session token and logs out when the token expires. The public forms, such as login, sign-up and password reset, use `fetch`, so that an expired token doesn't get in their way.
- **New admin page:** define its fields and columns in `src/admin/resources.ts` and render `AdminResourcePage`. Put the route inside `RequireAdmin`.
- **Home carousel and album covers:** admins choose the featured photos in `/admin/featured`, with a tab for each type of session (the album types of the settings). Both flags also have a switch in the list of the Photos page, and admins can set the cover with the star on each photo of an album page. See [Featured photos and album covers](../backend/README.md#featured-photos-and-album-covers).
- **Announcements:** the bar of the home page is not in the translation files. Admins write each announcement and its Spanish translation in `/admin/announcements`; for the Discounts type, the form lists the unused codes to add one to the texts.
- **Photo images:** the photo forms let admins choose between **Add URL** and **Upload from device** (choose a file or drag it). Uploading is not available yet: saving with a file shows a message and sends nothing. Once the app is deployed with cloud storage, implement `uploadImage()` in `src/admin/upload.ts` so it uploads the file and returns its storage path. That path is saved as the photo's `url`, and a saved `url` that doesn't start with `http(s)://` opens in the device option. The backend stores `url` in a `URLField`, which will need to accept storage paths too.
- **Passwords:** use `PasswordField` from `src/components/PasswordField.tsx`, which has the button to show what was typed.
- **Settings:** values that admins change in `/admin/settings` are read from `src/settings/settingsStore.ts`, with `useSettings()` in components and `getSettings()` elsewhere. `app.constant.ts` keeps their initial values, marked `Setting`, only for reference and as a fallback if they can't be loaded.
- **Types and constants:** declare interfaces and types in `src/interfaces/Interfaces.tsx`, and module-level constants in `src/constants/app.constant.ts`, not in the file that uses them. Functions, React contexts and the i18n setup stay in their own files.
- **Styles:** Material UI provides the components, and Tailwind handles layout, spacing and colors. Tailwind classes override Material UI's styles, so use `className` instead of `sx`.
- **Sessions:** they close after 30 minutes without using the mouse, keyboard or touch screen, counting every open tab (`src/auth/inactivity.ts`). While the user is active, the app tells the backend at most every 30 seconds. A component that keeps personal details on screen should hide them on `SESSION_IDLE_EVENT`, as `Checkout` does. To change the time, also change `AUTH_IDLE_TIMEOUT` in the backend.
- **Translations:** the app uses [i18next](https://www.i18next.com/) with `react-i18next`, in English (the default) and Spanish. Users pick the language in the menu between the cart and the user icon. Never write text for users in the code: add it to **both** `src/locale/en/translation.json` and `src/locale/es/translation.json`, under the page or component that shows it (`"loginPage": { "title": "Log in" }`), and show it with `const { t } = useTranslation()` and `t('loginPage.title')`. Texts used in several places are under `common`, `events` and `orderStatus`. Outside components, use `i18n.t` from `src/i18n.ts`. A test checks that both files have the same keys. To add a language, add it to `project.inlang/settings.json`, create its folder in `src/locale` and import it in `src/i18n.ts`. Messages that come from the backend are not translated.
- **Browser storage:** the session token, the time of the last activity, the cart and the chosen language are kept in `localStorage`.

## Content to edit

| What | Where |
|---|---|
| Testimonials (sample data) | `testimonialsPage` in `src/locale/*/translation.json`; the rating in `TESTIMONIALS_RATING`, in `src/constants/app.constant.ts`. The photos come from the albums: one per album type first, then other albums; each is the album's cover |
| Contact details: phone, email and studio address (sample data) | `/admin/settings`, Contact tab |
| Response time on the contact page | `contactPage.responseTimeValue` in `src/locale/*/translation.json` |
| Session description | `experiencesPage` in `src/locale/*/translation.json` |
| Home page carousel photos | The admin Photos page: mark them as Featured |
| About Me text (sample data) | `aboutMePage` in `src/locale/*/translation.json`; the photo in `/admin/settings`, Users tab |
| Print prices | `apps/orders/pricing.py`, in the backend |
