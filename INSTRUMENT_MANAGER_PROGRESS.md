# Instrument Manager: Project Progress & Reference

Ye file project ka single reference hai. Backend ya frontend mein kuch bhi naya bane, yahan update karte raho.

**Last updated:** 2026-12-12
**Status:** M1, M2 aur M3 complete. Auth, forgot/reset, first-login password, Users, permissions; saare masters (manufacturers + short code, categories, subcategories, products, hospitals + OT contact, doctors, repair vendors), company Settings, delivery channels. M3: saari core tables, models, `UnitStatus` enum aur `UnitStatusService` (sirf backend, abhi koi API/UI nahi). Agla: M4 (inward: purchase, units, labels, stock, repair-in).

---

## 1. Project overview

| Part | Tech | Folder |
|---|---|---|
| Backend API | Laravel 12, Sanctum (cookie/session auth), Spatie Permission, MySQL | `instrument-manager-api/` |
| Frontend | Vite + React (JavaScript), Redux Toolkit + RTK Query, React Router, Tailwind CSS | `instrument_frontend/` |

API base URL (local): `http://127.0.0.1:8000/api/v1`
Frontend (local): `http://localhost:5173`

---

## 2. How auth works (cookie based, no tokens)

Login ke liye token localStorage mein **nahi** rakhte. Laravel session cookie use hoti hai.

```
1. GET  /sanctum/csrf-cookie      -> 204, XSRF-TOKEN cookie milti hai
2. POST /api/v1/auth/login        -> 200, laravel_session cookie milti hai
3. GET  /api/v1/auth/me           -> user + role + permissions
4. POST /api/v1/auth/logout       -> 204, session khatam
```

- Axios `withCredentials: true` aur `withXSRFToken: true` ke saath cookies aur CSRF header khud bhejta hai.
- **Page refresh par:** Redux memory khaali ho jati hai, cookie bachi rehti hai. Isliye `App.jsx` start par `fetchMe()` call karta hai.
- `isInitialized` flag: jab tak `/me` ka jawab nahi aata, app "Loading..." dikhata hai (login page ka flicker rokne ke liye).
- Redux persist **use nahi karte**. Server hi sach hai (user/permissions har refresh par `/me` se aate hain).

### Dev setup: same-origin proxy

Vite dev server `/api` aur `/sanctum` ko Laravel (`127.0.0.1:8000`) par forward karta hai. Browser ko lagta hai sab ek hi site hai, isliye CORS aur cookie ki dikkat nahi aati.

**Backend `.env` mein ye line zaroori hai:**

```
SANCTUM_STATEFUL_DOMAINS=localhost:5173,127.0.0.1:5173,localhost:3000,127.0.0.1:8000
```

Badalne ke baad `php artisan config:clear`.

---

## 3. Backend: current API status

| Module | Endpoints | Frontend |
|---|---|---|
| Auth | `POST auth/login`, `GET auth/me`, `POST auth/logout`, `PUT auth/profile`, `PUT auth/password` | Done |
| Forgot / reset password | `POST auth/forgot-password`, `POST auth/reset-password` (6 req/min) | Done (`/forgot-password`, `/reset-password`) |
| Manufacturers | `GET/POST /manufacturers`, `GET/PUT/PATCH/DELETE /manufacturers/{id}`, `GET /manufacturers/options` | Done |
| Categories | same pattern, `/categories` | Done |
| Subcategories | same pattern, `/subcategories` | Done |
| Products | same pattern, `/products` | Done |
| Hospitals | same pattern, `/hospitals`, plus `GET /gst-states` | Done |
| Doctors | same pattern, `/doctors` | Done |
| Vendors (repair) | same pattern, `/vendors`. Identity hidden without `vendors.view_identity` | Done (`/vendors`) |
| Settings | `GET /settings` (`settings.view`), `PUT /settings` (`settings.update`) | Done (`/settings`) |
| Delivery channels | `GET /delivery-channels` (fixed enum) | API hook ready (`useGetDeliveryChannelsQuery`), UI M5 mein |
| Users management | `GET/POST /users`, `GET/PUT /users/{id}` (no delete, sirf deactivate), `GET /users/options`, `GET /access-options` | Done (`/users`) |

### M3 core: status engine (M4 se aage sab isi par)

- Tables aur poora status map backend `docs/API.md` ke "Core data model (M3)" section mein hain. Setup aur poora project flow dono repos ke `README.md` mein.
- **Unit ka status sirf `UnitStatusService` badalta hai.** `Unit` model khud rokta hai: service ke bahar status save karoge to `LogicException`.
  - Naya unit: `register()` (purchase = own + in_stock; repair-in = customer + under_repair + owner hospital).
  - Badlav: `transition($unit, $to, $movement, $note)`. Galat move par `InvalidUnitTransition` (API par 422 message).
  - Har badlav `unit_events` mein: kisne, kab, kahan se, kahan, kaunsa movement, unit kiske paas tha.
- Holder apne aap: office (in_stock, reserved, under_repair, returned), hospital (sold, demo, standby, emergency, repaired_delivered: movement ka hospital), vendor (with_vendor: movement ka vendor). Transit mein pichhla holder.
- Sale hote hi unit customer ki (owner = sale wala hospital). Repair ke liye wapas aaye to repair stock mein.
- Delivery fail: `out_for_delivery` se seedha `in_stock` (own) / `reserved` / `under_repair`.
- Accessories alag cheez nahi: `batch` type ke product ka ek `batch_stocks` row, quantity ke saath. Batch number/expiry nahi.
- Galat scan undo (`units.status_reverse`) M5 mein; `unit_events.is_reversal` column taiyaar hai.

### M2 masters: zaroori baatein

- **Manufacturer `short_code`:** required, unique, 2-6 capital letters (`shortCode` filter). Unit serial numbers isi se shuru honge (`OCUL-2612-00001`, M4). Purane manufacturers ko migration ne naam se code de diya (oculus = OCUL, shivam = SHIV), form se badal sakte ho. M4 ke baad, jab units ban jayein, code badalna band karna padega.
- **Vendors:** API `vendors.view_identity` ke bina `name, contact_person, phone, email, address, gstin` bhejti hi nahi. Response mein `identity_visible` flag aata hai.
  - List/search/sort bina permission ke sirf alias par (warna real naam search karke alias pata chal jata).
  - Create: `vendors.create` wala saari details bhar sakta hai (wo jaanta hi hai), lekin wapas sirf permission ke saath dikhti hain.
  - Edit bina permission ke: form mein sirf alias + active; backend baaki fields ignore karta hai.
  - `/vendors/options` ka label hamesha alias.
  - Admin role ke paas `vendors.*` hai, lekin `view_identity` nahi. Super-admin ise user ko extra permission ke taur par deta hai.
- **Hospital OT contact:** `ot_contact_name` + `ot_contact_phone`, dono optional lekin ek bharo to dusra bhi zaroori. Ye phone delivery OTP ka 2nd number hai (M5).
- **Settings:** ek hi row (`Setting::current()` backend mein). Company (name, address, state, GSTIN, phone), 4 document prefixes (alag-alag hone chahiye), demo default days, reminder defaults (demo reminder days before, repeat every N days, warranty/AMC lead months). Bina `settings.update` ke page read-only dikhta hai.
- **Delivery channels:** backend `App\Enums\DeliveryChannel` (in_house, rapido, porter, courier, other). Frontend list API se leta hai, hardcode nahi.

### First-login password (`must_change_password`)

- Admin naya user banaye ya kisi user ka password set kare: backend `must_change_password = true` karta hai.
- User khud password badle (`PUT auth/password`) ya reset link se rakhe: `false`.
- `/me` aur users list dono mein ye flag aata hai.
- Frontend: `ProtectedRoutes` flag true hone par har route ko `/change-password` par bhej deta hai. Password badalte hi `authSlice` flag false karta hai aur user Dashboard par jata hai.
- Users list mein aise user ke naam ke saath "Temp password" tag dikhta hai.
- Ye sirf frontend redirect hai. Backend abhi baaki APIs ko block nahi karta.

### Roles and permissions

Source of truth: backend `app/Support/Permissions.php`. Badalne ke baad `php artisan db:seed --class=RolesAndPermissionsSeeder`.

- Permission format: `<module>.<action>`, jaise `products.create`. Actions: `view`, `create`, `update`, `delete`.
- Master modules: manufacturers, categories, subcategories, products, hospitals, doctors, vendors.
- Operation modules: purchases, units, stock, sales, demos, repairs, standby, emergencies, dispatches, returns, invoices.
- Management modules: reports, settings. Aur `users`.
- Special permissions (kisi role mein default nahi, super-admin extra permission ke taur par deta hai):
  `vendors.view_identity`, `prices.view`, `units.scan`, `dispatches.otp_override`, `units.status_reverse`.
- Roles:
  - `super-admin`: sab kuch (Gate::before).
  - `admin`: saare modules ki view/create/update/delete, lekin `users.*` aur special permissions nahi.
  - `staff`: master + operation modules ka `.view`, plus `units.scan`. Reports/settings nahi.
- `/me` response mein `permissions[]` aati hai (super-admin ke liye saari). Frontend isi se UI control karta hai.
- `/access-options` deta hai: `roles` (admin, staff aur unki permissions), `modules` (CRUD permissions module-wise), `special` (`{ name, description }`). Users form ka `PermissionPicker` special ko alag section mein dikhata hai.

### List API query params (manufacturers, categories)

`search`, `sort` (`name`, manufacturers mein `country` bhi), `direction` (`asc`/`desc`), `per_page` (1 se 100, default 15), `page`.

### Error codes aur frontend behaviour

| Status | Matlab | Frontend kya karta hai |
|---|---|---|
| 401 | Session nahi/expire | Redux `user` clear, login page par redirect, toast |
| 403 | Permission nahi | Toast |
| 419 | CSRF/session timeout | Toast: page refresh karo |
| 422 | Validation error | Field ke neeche message (toast nahi) |
| 429 | Too many attempts | Toast |
| 5xx | Server error | Toast |
| Network error | Backend band/net nahi | Toast |

---

## 4. Frontend: folder structure (current)

`features/` folder `src/` ke **bahar** (project root par) hai. Isliye imports `../features/...` aur `../../src/lib/...` jaise hain.

```
instrument_frontend/
  features/
    api/baseApi.js               RTK Query base (tags: Manufacturer, Category, Subcategory, Product, Hospital, Doctor, User)
    auth/authSlice.js            login, fetchMe, logout, updateProfile, changePassword (+ must_change_password clear)
    manufacturers/  categories/ (categoriesApi, subcategoriesApi)  products/  hospitals/  doctors/  gst/  users/
    vendors/vendorsApi.js
    settings/settingsApi.js      settings get/update + delivery channels
  src/
    main.jsx                     Provider, Toaster, 401 handler
    App.jsx                      fetchMe on start + isInitialized gate + RouterProvider
    store.js                     auth reducer + baseApi reducer/middleware
    config/navItems.jsx          sidebar groups: Administration (Users, Settings), Master data (... Repair vendors)
    hooks/                       usePermission (can('module.action')), useDebounce
    lib/                         axios, axiosBaseQuery, formErrors, error, inputFilters, validators
    routes/
      routes.jsx                 createBrowserRouter
      ProtectedRoutes.jsx        login required + must_change_password redirect
      GuestsRoutes.jsx           sirf bina login wale (login, forgot-password)
      RequirePermission.jsx      page-level permission guard (403 screen)
                                 /reset-password public hai (email link login hone par bhi khule)
    componenets/                 (spelling aisi hi hai, imports isi naam se)
      layout/  AppLayout, AuthLayout, Sidebar, Topbar
      ui/      FormField, FormSelect, FormCheckbox, FormCheckboxGroup, FormTextarea,
               Modal, ConfirmDialog, Pagination, StatusBadge
      <module>/  <Module>FormModal (manufacturers, categories, subcategories, products, hospitals, doctors)
      vendors/ VendorFormModal (identity fields sirf create ya view_identity par)
      users/   UserFormModal, PermissionPicker (CRUD grid + special permissions)
    pages/
      LoginPage, ForgotPasswordPage, ResetPasswordPage, Dashboard, ProfilePage, ChangePasswordPage,
      ManufacturersPage, CategoriesPage, SubcategoriesPage, ProductsPage, HospitalsPage, DoctorsPage,
      VendorsPage, SettingsPage, UsersPage
```

### Packages

```bash
npm i @reduxjs/toolkit react-redux react-router-dom axios react-hook-form zod @hookform/resolvers tailwindcss @tailwindcss/vite react-hot-toast
```

---

## 5. Key conventions (naye code mein inhe follow karna)

### 5.1 State kahan rakhein

- **Redux slice:** poore app ka data (login user, permissions).
- **RTK Query:** server se aane wala list/detail data (cache, loading, refetch apne aap).
- **Local `useState`:** jo sirf ek component ka ho (modal open/close, search text, page number).

### 5.2 Validation: 3 layers

| Layer | Kaam | Kahan |
|---|---|---|
| Input filter | Galat character type hi nahi hota, maxLength par typing ruk jati hai, amber hint dikhta hai | `FormField` ke `filter` aur `maxLength` props |
| Zod schema | Submit par final check | `lib/validators.js` ke helpers |
| Laravel validation | Asli security, 422 field errors | `applyServerErrors` se field ke neeche |

Filters (`lib/inputFilters.js`): `digits`, `decimal`, `letters`, `name`, `phone`, `email`, `alphanumeric`.

**Rules of thumb:**
- Filter wahan lagao jahan data type pakka ho (phone, country, contact person, email).
- Manufacturer/category **name** par letters-only filter nahi (3M, X-Ray 2 jaise naam).
- Email field mein `type="text"` + `filter="email"` (type="email" cursor position kharab karta hai).
- Number field ke liye `type="number"` mat use karo, `filter="digits"` use karo.
- Optional field khaali ho to `null` jana chahiye. Zod helpers (`optionalString`, `phoneField`, `urlField`, `optionalEmail`) ye khud karte hain.

### 5.3 Toast aur error handling

- Success toast: component mein `toast.success(...)`.
- Error toast: `lib/axios.js` ka interceptor khud dikhata hai (401, 403, 419, 429, 5xx, network). **422 par toast nahi**, wo form field ke neeche dikhta hai.
- Jis request ko global toast nahi chahiye (login, fetchMe, logout), usme `{ skipGlobalError: true }` pass karo.
- `setUnauthorizedHandler` (main.jsx mein) circular import se bachne ke liye hai.
- Thunk errors: `.unwrap()` ka payload seedha Laravel ka response hota hai. **RTK Query mutation** ka error `{ status, data }` hota hai, isliye wahan `applyServerErrors(err?.data, setError)`.

### 5.4 Logout/session expire par cache reset

`baseApi.util.resetApiState()` dispatch hota hai (Topbar ke logout mein aur 401 handler mein), taaki doosre user ko purana data na dikhe.

### 5.5 Permission-based UI

- Sidebar: `navItems.js` ki `permission` ke hisaab se filter.
- Page: `<RequirePermission permission="x.view">` se wrap.
- Buttons: `can('x.create')`, `can('x.update')`, `can('x.delete')`.
- Ye sirf UI ke liye hai. Asli rokne ka kaam backend (403) karta hai.

---

## 6. Naya module banane ki recipe

Subcategories, products, hospitals, doctors sab isi tareeke se banenge.

1. `features/<module>/<module>Api.js`: endpoints + tags (`injectEndpoints`). `baseApi.js` ke `tagTypes` mein naya tag add karo.
2. `components/<module>/<Module>FormModal.jsx`: zod schema + fields (create/edit ek hi form).
3. `pages/<Module>Page.jsx`: table, search (debounced), sort, pagination, delete confirm.
4. `routes.jsx` mein route (`RequirePermission` ke saath) aur `navItems.js` mein menu entry.
5. Foreign key wale fields (jaise product ka manufacturer/category) ke liye `/options` endpoints se dropdown banao.

---

## 7. Setup checklist (naye machine par)

**Backend**
1. `composer install`
2. `.env` banao (`.env.example` se), `php artisan key:generate`, `DB_*` set karo
3. `SEED_ADMIN_PASSWORD` set karo (bina iske admin nahi banta), optional `SEED_ADMIN_NAME`, `SEED_ADMIN_EMAIL`
4. `SANCTUM_STATEFUL_DOMAINS` mein `localhost:5173` add karo
5. `php artisan migrate --seed`
6. `php artisan serve`

**Frontend**
1. `npm install`
2. `npm run dev`
3. `http://localhost:5173` par kholo (`127.0.0.1` par nahi, cookie ek hi host par rehni chahiye)

---

## 8. Known gotchas (jo ek baar pakde ja chuke hain)

| Symptom | Wajah | Fix |
|---|---|---|
| Hamesha "Loading..." | `App.jsx` mein flag ka spelling galat (`isInitailized`) | `state.auth.isInitialized` |
| Request URL mein `/undefined/...` | Env variable define nahi tha | Relative paths use karo (`/api/v1`, `/sanctum/...`) |
| Login par 419 | CSRF cookie nahi mili / stateful domain missing | `csrf()` login se pehle, `.env` mein `localhost:5173` |
| Refresh par logout | `fetchMe` dispatch hi nahi ho raha | `RouterProvider` `App.jsx` mein rakho, `main.jsx` mein nahi |
| `/me` par 401 login se pehle | Normal hai | `fetchMe` mein `skipGlobalError: true` |
| Cookie delete karne ke baad 401 | Normal (session khatam) | App login page par aana chahiye |
| `.env` / APP_KEY | `.env.example` mein real `APP_KEY` pada tha | Git push se pehle `.env.example` mein `APP_KEY=` khaali karo, `.env` share mat karo |

---

## 9. Dhyan dene wali baatein (confirm karna baaki)

- **Paginated response shape:** frontend `{ data: [...], meta: { current_page, last_page, from, to, total } }` maan kar chalta hai (Laravel ka standard). Network tab mein ek baar confirm kar lo.
- **Backend max lengths:** API docs (`docs/API.md`) mein sirf ye likhi hain: manufacturer name 150, country 80, phone 30, category name 120, description 500, profile name 2-120, profile email 150, profile phone 30. Manufacturer ke contact person (150), email (150), website (255), address (500) aur password ki limits frontend mein **andaze** se hain. Backend Form Request files dekh kar match kar lo.
- Phone mein kam se kam 7 digits ka rule frontend ka apna hai.
- Password minimum 8 characters frontend ka andaza hai, asli rule backend ka hai.

---

## 10. Progress log

| Date | Kya hua |
|---|---|
| 2026-12-07 | Backend: auth, roles/permissions seeders |
| 2026-12-08 | Frontend: Vite setup, proxy, axios + CSRF |
| 2026-12-08 | Redux auth slice, login page, protected/guest routes, session restore |
| 2026-12-08 | App layout, sidebar (permission-based), profile dropdown |
| 2026-12-08 | Edit profile, change password |
| 2026-12-08 | Global toast, API error interceptor, input filters, shared validators |
| 2026-12-08 | RTK Query setup, Manufacturers (list, search, sort, pagination, create, edit, delete) |
| 2026-12-08 | Categories (same pattern) |
| 2026-12-09 | Subcategories, Products, Hospitals (GST), Doctors |
| 2026-12-12 | M1: Users page, forgot/reset password pages, `must_change_password` (backend + redirect), naye permission modules + special permissions, backend tests (`tests/Feature/UserAccessTest.php`) |
| 2026-12-12 | Dono repos ke README naye sire se: project flow, setup, architecture. Backend API reference `docs/API.md` mein shift. `.env.example` mein setup keys add, public APP_KEY hataya |
| 2026-12-12 | M3: core tables (purchases, units, batch stock, movements, standby cases, dispatches, OTP, unit events, invoices, warranties, messages, reminders, serial/document sequences), enums, `UnitStatusService`. Tests `tests/Feature/UnitStatusServiceTest.php` (har from/to pair) |
| 2026-12-12 | M2: manufacturer short_code, repair vendors (identity hiding), hospital OT contact, Settings page, delivery channels enum. Backend tests `tests/Feature/MastersCompletionTest.php`. `CrudService` mein `searchableColumns()`, `sortableColumns()`, `$labelColumn` hooks |

---

## 11. Next steps / TODO

- [x] Backend + frontend: subcategories, products, hospitals, doctors
- [x] Users management + role/permission assign (M1)
- [x] Forgot / reset password, first-login password change (M1)
- [x] M2: masters completion (manufacturer short_code, vendors, hospital OT contact, settings, delivery channels)
- [x] M3: core database + status engine
- [ ] M4: inward (purchase, units, QR labels, stock, repair-in)
- [ ] Dashboard par asli data (abhi sirf welcome message)
- [ ] 404 page (abhi unknown URL `/` par redirect hota hai)
- [ ] Error boundary
- [ ] Lint warnings saaf karna (`npm run lint`). `npm run build` 2026-12-12 ko pass hua.
- [ ] Deployment: frontend aur API ek hi top-level domain par, production `SANCTUM_STATEFUL_DOMAINS`
- [ ] `ManufacturersPage` aur `CategoriesPage` ka common hissa (search/pagination/delete flow) generic table mein tab nikalna jab 3-4 modules ban jayein

---

## 12. Naye kaam ke baad update kaise karein

1. Section 3 (API status) ki table mein module ka status badlo.
2. Section 4 mein naye files/folders add karo.
3. Section 10 mein date ke saath ek line add karo.
4. Section 11 mein jo kaam hua use `[x]` karo.
5. Koi nayi dikkat aayi aur solve hui to Section 8 mein ek row add karo.