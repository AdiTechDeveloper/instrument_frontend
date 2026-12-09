# Instrument Manager: Project Progress & Reference

Ye file project ka single reference hai. Backend ya frontend mein kuch bhi naya bane, yahan update karte raho.

**Last updated:** 2026-12-08
**Status:** Auth, layout, profile, change password, Manufacturers aur Categories (frontend + backend) complete.

---

## 1. Project overview

| Part | Tech | Folder |
|---|---|---|
| Backend API | Laravel 12, Sanctum (cookie/session auth), Spatie Permission, MySQL | `instrument-manager-api/` |
| Frontend | Vite + React (JavaScript), Redux Toolkit + RTK Query, React Router, Tailwind CSS | `instrument-manager-web/` |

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
| Manufacturers | `GET/POST /manufacturers`, `GET/PUT/PATCH/DELETE /manufacturers/{id}`, `GET /manufacturers/options` | Done (list, create, edit, delete) |
| Categories | `GET/POST /categories`, `GET/PUT/PATCH/DELETE /categories/{id}`, `GET /categories/options` | Done (list, create, edit, delete) |
| Subcategories | Backend pending | Pending |
| Products | Backend pending | Pending |
| Hospitals | Backend pending | Pending |
| Doctors | Backend pending | Pending |
| Users management | Backend pending | Pending |

`/options` endpoints (dropdown ke liye `{ value, label }` list) frontend mein abhi use nahi hue. Products form mein manufacturer/category dropdown banate waqt kaam aayenge.

### Roles and permissions

- Roles: `super-admin` (sab kuch), `admin` (master data ki sab permissions, users ki nahi), `staff` (sirf `.view`).
- Permission format: `<module>.<action>`, jaise `products.create`.
- Actions: `view`, `create`, `update`, `delete`.
- Modules: manufacturers, categories, subcategories, products, hospitals, doctors, users.
- `/me` response mein `permissions[]` aati hai (super-admin ke liye saari). Frontend isi se UI control karta hai.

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
instrument-manager-web/
  features/
    api/
      baseApi.js                 RTK Query base (tags: Manufacturer, Category)
    auth/
      authSlice.js               login, fetchMe, logout, updateProfile, changePassword
    manufacturers/
      manufacturersApi.js        list/create/update/delete endpoints
    categories/
      categoriesApi.js
  src/
    main.jsx                     Provider, Toaster, 401 handler
    App.jsx                      fetchMe on start + isInitialized gate + RouterProvider
    store.js                     auth reducer + baseApi reducer/middleware
    index.css                    @import "tailwindcss";
    config/
      navItems.js                sidebar menu + required permission
    hooks/
      usePermission.js           can('module.action')
      useDebounce.js             search ke liye 400ms delay
    lib/
      axios.js                   axios instance, CSRF, global error interceptor
      axiosBaseQuery.js          RTK Query ko axios se jodta hai
      formErrors.js              applyServerErrors (422 -> form fields)
      inputFilters.js            typing-time filters (digits, letters, phone, email...)
      validators.js              shared zod rules
    routes/
      routes.jsx                 createBrowserRouter
      ProtectedRoute.jsx         login required
      GuestRoute.jsx             sirf bina login wale (login page)
      RequirePermission.jsx      page-level permission guard (403 screen)
    components/
      layout/  AppLayout, Sidebar, Topbar (profile dropdown)
      ui/      FormField, FormSelect, FormCheckbox, FormTextarea,
               Modal, ConfirmDialog, Pagination
      manufacturers/  ManufacturerFormModal
      categories/     CategoryFormModal
    pages/
      LoginPage, DashboardPage, ProfilePage, ChangePasswordPage,
      ManufacturersPage, CategoriesPage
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
- **Backend max lengths:** README mein sirf ye likhi hain: manufacturer name 150, country 80, phone 30, category name 120, description 500, profile name 2-120, profile email 150, profile phone 30. Manufacturer ke contact person (150), email (150), website (255), address (500) aur password ki limits frontend mein **andaze** se hain. Backend Form Request files dekh kar match kar lo.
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

---

## 11. Next steps / TODO

- [ ] Backend: subcategories, products, hospitals, doctors endpoints, phir frontend (recipe section 6)
- [ ] Backend: users management + role/permission assign, phir frontend `users` module
- [ ] Dashboard par asli data (abhi sirf welcome message)
- [ ] 404 page (abhi unknown URL `/` par redirect hota hai)
- [ ] Error boundary
- [ ] ESLint check aur production build test (`npm run build`)
- [ ] Deployment: frontend aur API ek hi top-level domain par, production `SANCTUM_STATEFUL_DOMAINS`
- [ ] `ManufacturersPage` aur `CategoriesPage` ka common hissa (search/pagination/delete flow) generic table mein tab nikalna jab 3-4 modules ban jayein

---

## 12. Naye kaam ke baad update kaise karein

1. Section 3 (API status) ki table mein module ka status badlo.
2. Section 4 mein naye files/folders add karo.
3. Section 10 mein date ke saath ek line add karo.
4. Section 11 mein jo kaam hua use `[x]` karo.
5. Koi nayi dikkat aayi aur solve hui to Section 8 mein ek row add karo.