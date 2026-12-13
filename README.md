# Instrument Manager – Web app (frontend)

The browser and mobile app of Instrument Manager: office staff manage masters,
stock and outward movements here, and field staff use it on their phones for
deliveries, OTPs and barcode scans.

It is a React app that talks to the Laravel API in the sibling repository
`instrument-manager-api`. Both must run together.

| Repository | What it is | Runs on |
| --- | --- | --- |
| `instrument_frontend` (this one) | React 19 + Vite app | `http://localhost:5173` |
| `instrument-manager-api` | Laravel 12 API and database | `http://127.0.0.1:8000` |

**The business flow, the module plan (M1–M10) and the unit status rules are
explained in the API repository's README.** This file covers the frontend only.

Other documents:

| Document | Contents |
| --- | --- |
| `../instrument-manager-api/README.md` | Project overview, business flow, backend setup |
| `../instrument-manager-api/docs/API.md` | Every endpoint and its JSON |
| [INSTRUMENT_MANAGER_PROGRESS.md](INSTRUMENT_MANAGER_PROGRESS.md) | Progress log, conventions, known gotchas |

---

## 1. Run it

Requirements: Node.js 20 or newer, and the API running on `127.0.0.1:8000` (see
the API README, section 3).

```bash
npm install
npm run dev
```

Open **`http://localhost:5173`** and sign in with the super admin created by the
API seeder (`SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` in the API's `.env`).

Use `localhost`, not `127.0.0.1`: the session cookie belongs to one host, and the
API only accepts cookie sign-in from the hosts in `SANCTUM_STATEFUL_DOMAINS`.

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server with hot reload on port 5173 |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | Lint with oxlint |

No `.env` is needed. `vite.config.js` forwards `/api` and `/sanctum` to
`http://127.0.0.1:8000`, so the browser sees one site and there is no CORS setup.

## 2. What the user sees

| Page | Path | Needs permission |
| --- | --- | --- |
| Login, Forgot password | `/login`, `/forgot-password` | Signed out only |
| Reset password (link from email) | `/reset-password?token=…&email=…` | Anyone |
| Dashboard | `/` | Signed in |
| Profile, Change password | `/profile`, `/change-password` | Signed in |
| Users | `/users` | `users.view` |
| Settings (company, invoice prefixes, reminder defaults) | `/settings` | `settings.view` (saving needs `settings.update`) |
| Manufacturers, Categories, Subcategories, Products | `/manufacturers` … `/products` | `<module>.view` |
| Hospitals, Doctors, Repair vendors | `/hospitals`, `/doctors`, `/vendors` | `<module>.view` |
| Purchases (list, new, detail + label printing) | `/purchases`, `/purchases/new`, `/purchases/:id` | `purchases.view` (new needs `purchases.create`) |
| Stock: Own / Repair / Accessories tabs | `/stock` | `units.view` for the unit tabs, `stock.view` for Accessories |
| Unit detail with timeline | `/units/:id` | `units.view` |
| Repairs (list, repair-in, detail with photos) | `/repairs`, `/repairs/new`, `/repairs/:id` | `repairs.view` (repair-in needs `repairs.create`) |
| My jobs (staff, mobile): OTP, proof photo, mark collected | `/my-jobs` | Signed in (shows jobs assigned to me) |
| Scan (camera / USB / typed): collect, mark returned, return check | `/scan` | `units.scan` |
| Dispatches board | `/dispatches` | `dispatches.view` |
| Movement page (any sale/demo/repair...): deliver, pickup, transfer, delivery challan | `/movements/:id` | `dispatches.view` |
| Sales (list, new sale, detail with invoice PDF, cancel) | `/sales`, `/sales/new`, `/sales/:id` | `sales.view` (new needs `sales.create` and `prices.view`) |
| Demos (list with Active / Ending soon / Overdue tabs, new demo, detail, convert to sale) | `/demos`, `/demos/new`, `/demos/:id`, `/demos/:id/convert` | `demos.view` (new: `demos.create` + `prices.view`; convert: `demos.update` + `sales.create` + `prices.view`) |

The sidebar shows only the pages the user may open, and Add/Edit/Delete buttons
appear only with the matching `create`/`update`/`delete` permission. This is for
the user's convenience: the API checks every permission again and answers `403`.

Cost and price fields, columns and invoice amounts are shown only with `prices.view`. Label PDFs are fetched
with axios (session cookie) and opened in a new tab for printing.

Camera scanning (`html5-qrcode`) needs https or localhost.

Also: vendor repairs, standby cases and emergencies (`/vendor-repairs`, `/standby`, `/emergencies`), message
templates and log (`/message-templates`, `/message-log`), reports with Excel export (`/reports`), the dashboard
(`/`), a notification bell in the top bar, a 404 page and an error boundary. Deployment: `../instrument-manager-api/DEPLOY.md`.

## 3. How the app works

### 3.1 Start-up and sign-in

```
App starts ─► GET /auth/me ─┬─ 200: user + permissions saved in Redux ─► pages
                            └─ 401: not signed in ─► /login
Login ─► GET /sanctum/csrf-cookie ─► POST /auth/login ─► user saved ─► Dashboard
```

- Sign-in uses the Laravel session **cookie**; no token is stored in the browser.
  Axios sends cookies and the `X-XSRF-TOKEN` header itself
  (`withCredentials`, `withXSRFToken`).
- After a page refresh Redux is empty but the cookie is still there, so
  `App.jsx` calls `/auth/me` again and shows "Loading…" until it answers.
- **First sign-in:** when an admin created the account or set the password,
  `/auth/me` returns `must_change_password: true` and every page redirects to
  `/change-password` until the user picks their own password.
- On logout or a `401`, the user and all cached API data are cleared, so the
  next person on the same browser sees nothing of the previous one.

### 3.2 Data from the API

- **RTK Query** (`features/api/baseApi.js`) handles all lists and forms: caching,
  loading states and refetch after a save. Each module adds its endpoints with
  `injectEndpoints` in `features/<module>/<module>Api.js`.
- **Redux slice** (`features/auth/authSlice.js`) holds only the signed-in user.
- **Local `useState`** holds page-only things: search text, page number, which
  modal is open.

### 3.3 Errors

`src/lib/axios.js` shows one toast for every failed request, so pages do not
repeat it:

| Status | What the user sees |
| --- | --- |
| `401` | "Session expired" toast, signed out, back to login |
| `403` | "You do not have permission" toast |
| `419` | "Session expired, refresh the page" toast |
| `422` | Message under the form field (no toast) |
| `429`, `5xx`, network | Toast |

### 3.4 Forms

Three layers, each with its own job:

1. **Input filters** (`src/lib/inputFilters.js`, `filter` prop of `FormField`):
   wrong characters cannot even be typed (digits only, phone, GSTIN, short code…).
2. **Zod schema** (`src/lib/validators.js`): checked on submit.
3. **Laravel validation**: the real check. `applyServerErrors()` puts each `422`
   message under its field.

Empty optional fields are sent as `null`.

## 4. Folder map

```
features/                    (outside src/, so imports look like ../../features/...)
  api/baseApi.js             RTK Query base and cache tags
  auth/authSlice.js          login, fetchMe, logout, updateProfile, changePassword
  <module>/<module>Api.js    endpoints per module: manufacturers, categories, products,
                             hospitals, doctors, vendors, users, settings, gst
src/
  main.jsx  App.jsx  store.js
  config/navItems.jsx        sidebar groups and the permission each item needs
  hooks/                     usePermission → can('module.action'), useDebounce
  lib/                       axios, axiosBaseQuery, formErrors, inputFilters, validators
  routes/                    routes.jsx, ProtectedRoutes (sign-in + first-login redirect),
                             GuestsRoutes, RequirePermission (403 screen)
  componenets/               (spelled like this in the code)
    layout/                  AppLayout, AuthLayout, Sidebar, Topbar
    ui/                      FormField, FormSelect, FormTextarea, FormCheckbox, Modal,
                             ConfirmDialog, Pagination, StatusBadge
    <module>/                <Module>FormModal (create and edit in one form)
    users/                   UserFormModal, PermissionPicker
  pages/                     one page per route
```

## 5. Adding a new module page

Follow the existing Manufacturers files as the template:

1. `features/<module>/<module>Api.js`: list, options, create, update, delete with
   `injectEndpoints`; add the tag name to `tagTypes` in `baseApi.js`.
2. `src/componenets/<module>/<Module>FormModal.jsx`: zod schema, fields, one form
   for create and edit.
3. `src/pages/<Module>Page.jsx`: table, debounced search, sort, pagination,
   delete confirmation, buttons behind `can(...)`.
4. `src/routes/routes.jsx`: the route wrapped in `<RequirePermission permission="<module>.view">`.
5. `src/config/navItems.jsx`: the sidebar entry with the same permission.
6. Check with `npm run lint` and `npm run build`, then add a line to the progress file.

## 6. Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| Stuck on "Loading…" | The API is not running on `127.0.0.1:8000`. |
| `419` on login | Opened on `127.0.0.1` or `SANCTUM_STATEFUL_DOMAINS` in the API is missing `localhost:5173`. |
| Signed out after every refresh | Use `http://localhost:5173`, not `127.0.0.1`. |
| A page shows "403" | The user lacks `<module>.view`. A super admin can add it on the Users page. |
| Every page sends me to Change password | The account still has a temporary password. Set a new one. |
| Reset link from email does nothing | Locally the email is not sent; copy the link from the API's `storage/logs/laravel.log`. |

## 7. Production build

```bash
npm run build
```

Serve `dist/` from the same top-level domain as the API (for example
`app.example.com` and `api.example.com`, or one domain with `/api` proxied), and
add the app's host to the API's `SANCTUM_STATEFUL_DOMAINS`. Every unknown path must
fall back to `index.html` so that React Router handles it.
