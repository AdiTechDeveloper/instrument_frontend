# Frontend ka naksha (Instrument Manager web app)

React 19 + Vite + RTK Query + Tailwind 4 + react-hook-form + zod.
Chalana: `npm run dev` → `http://localhost:5173`. Setup: `README.md`. App use karna: `../PROJECT_GUIDE.md`.

Ye file batati hai **kaunsa page kis file mein hai** aur **field / label / menu badalna ho to kahan**.

> Dhyan: folder ka naam `src/componenets` (spelling aisi hi hai, mat badlo), aur `features/` folder `src/` ke **bahar** hai.

---

## 1. Data kaise aata hai

```
Page (src/pages/XPage.jsx)
  └─ hook: useGetXQuery() / useCreateXMutation()      ← features/<module>/<module>Api.js
        └─ baseApi (features/api/baseApi.js) ─► axios (src/lib/axios.js, cookie + CSRF) ─► /api/v1/...
```

- Save / delete ke baad list apne aap refresh hoti hai: `providesTags` / `invalidatesTags` (tag naam `baseApi.js` ke `tagTypes` mein).
- Login user + permissions Redux mein: `features/auth/authSlice.js`.
- Button dikhana / chhupana: `const { can } = usePermission()` → `can('sales.create')` ya `can(['units.view', 'stock.view'])` (koi ek).
- Page par permission: `src/routes/routes.jsx` ka `guarded(path, permission, <Page />)`. Backend phir bhi har cheez check karta hai.

---

## 2. Folder map

```
features/                     API hooks, har module ki ek file
  api/baseApi.js              RTK Query base + cache tags
  auth/authSlice.js           login, me, logout, profile, password
  manufacturers/ categories/ products/ hospitals/ doctors/ vendors/ users/ settings/ gst/
  inventory/inventoryApi.js   purchases, units, stock, repairs, product/doctor options
  dispatch/dispatchApi.js     dispatches, OTP, my jobs, movement, scan, transfer, undo
  sales/salesApi.js           sales, cancel
  demos/demosApi.js           demos, defaults, convert, cancel
  service/serviceApi.js       vendor repairs, standby, emergencies, repair invoice
  messages/messagesApi.js     message templates, message log, alerts (bell)
  reports/reportsApi.js       dashboard, reports
src/
  config/navItems.jsx         SIDEBAR: menu groups, icon, permission
  routes/                     routes.jsx (saare URLs), ProtectedRoutes, GuestsRoutes, RequirePermission
  hooks/                      usePermission, useDebounce
  lib/
    axios.js, axiosBaseQuery.js, error.js, formErrors.js   API + error handling
    inputFilters.js           Input mein sirf digits / decimal / phone ... (type karte waqt rokta hai)
    validators.js             Common zod rules
    download.js               openFile / downloadFile (PDF), money (₹), formatDate
    holder.js, dispatch.js, sales.js, demos.js   chhote helpers (badge text / rang)
  componenets/
    layout/                   AppLayout, Sidebar, Topbar, AuthLayout
    ui/                       FormField, FormSelect, FormTextarea, FormCheckbox(Group), Modal, ConfirmDialog, Pagination, StatusBadge
    <module>/<Module>FormModal.jsx   Create + Edit ek hi form (masters)
    users/                    UserFormModal, PermissionPicker
    inventory/                UnitStatusBadge (status ke rang), WarrantyInfo
    dispatch/                 DispatchFormModal, DispatchCard (OTP, proof...), MovementDispatches (Deliver / Pickup / Transfer box)
  pages/                      Har URL ka ek page
```

---

## 3. Page → file

| Menu / URL | Page file | Form / component | API file |
| --- | --- | --- | --- |
| Login, Forgot, Reset password | `LoginPage`, `ForgotPasswordPage`, `ResetPasswordPage` | - | `authSlice` |
| Profile, Change password | `ProfilePage`, `ChangePasswordPage` | - | `authSlice` |
| Dashboard `/` | `Dashboard` | - | - |
| My jobs `/my-jobs` | `MyJobsPage` | `DispatchCard` | `dispatchApi` |
| Scan `/scan` | `ScanPage` (html5-qrcode) | - | `dispatchApi` |
| Dispatches `/dispatches` | `DispatchesPage` | - | `dispatchApi` |
| Movement `/movements/:id` | `MovementPage` | `MovementDispatches` | `dispatchApi` |
| Sales `/sales` | `SalesPage` | - | `salesApi` |
| New sale `/sales/new` | `SaleCreatePage` | (form page ke andar hi) | `salesApi`, `inventoryApi` |
| Sale detail `/sales/:id` | `SaleDetailPage` | `CancelModal` (same file), `MovementDispatches` | `salesApi` |
| Demos `/demos` | `DemosPage` (tabs) | - | `demosApi` |
| New demo `/demos/new` | `DemoCreatePage` | `InStockUnitPicker` | `demosApi` |
| Demo detail `/demos/:id` | `DemoDetailPage` | `CancelModal` (same file), `MovementDispatches` | `demosApi` |
| Convert `/demos/:id/convert` | `DemoConvertPage` | `sales/ConvertToSaleForm` | `demosApi` |
| Vendor repairs `/vendor-repairs`, `/new`, `/:id` | `VendorRepairsPage`, `VendorRepairCreatePage`, `VendorRepairDetailPage` | `InStockUnitPicker` (query), `ReasonModal` | `serviceApi` |
| Standby `/standby`, `/new`, `/:id` | `StandbyPage`, `StandbyCreatePage`, `StandbyDetailPage` | `MovementDispatches` (har standby unit) | `serviceApi` |
| Emergencies `/emergencies`, `/new`, `/:id`, `/:id/convert` | `EmergenciesPage`, `EmergencyCreatePage`, `EmergencyDetailPage`, `EmergencyConvertPage` | `ConvertToSaleForm` | `serviceApi` |
| Repair invoice (repair page) | `RepairDetailPage` | `inventory/RepairInvoiceModal` | `serviceApi` |
| Message templates / log | `MessageTemplatesPage`, `MessageLogPage` | - | `messagesApi` |
| Ghanti (har page) | `layout/Topbar` | `layout/AlertsBell` | `messagesApi` |
| Dashboard `/` | `Dashboard` | - | `reportsApi` |
| Reports `/reports` | `ReportsPage` | - | `reportsApi` (Excel: `downloadFile`) |
| Galat URL | `NotFoundPage` | - | - |
| Page crash | - | `layout/ErrorBoundary` (`RouteError` + app wrapper) | - |
| Purchases `/purchases`, `/new`, `/:id` | `PurchasesPage`, `PurchaseCreatePage`, `PurchaseDetailPage` | - | `inventoryApi` |
| Stock `/stock` | `StockPage` (3 tabs) | `UnitStatusBadge` | `inventoryApi` |
| Unit detail `/units/:id` | `UnitDetailPage` | `WarrantyInfo`, `DispatchFormModal` | `inventoryApi`, `dispatchApi` |
| Repairs `/repairs`, `/new`, `/:id` | `RepairsPage`, `RepairInPage`, `RepairDetailPage` | `MovementDispatches` | `inventoryApi` |
| Users `/users` | `UsersPage` | `users/UserFormModal`, `PermissionPicker` | `usersApi` |
| Settings `/settings` | `SettingsPage` | - | `settingsApi` |
| Manufacturers | `ManufacturersPage` | `manufacturers/ManufacturerFormModal` | `manufacturersApi` |
| Categories / Subcategories | `CategoriesPage`, `SubcategoriesPage` | `CategoryFormModal`, `SubcategoryFormModal` | `categoriesApi`, `subcategoriesApi` |
| Products | `ProductsPage` | `products/ProductFormModal` | `productsApi` |
| Hospitals | `HospitalsPage` | `hospitals/HospitalFormModal` | `hospitalsApi`, `gstApi` |
| Doctors | `DoctorsPage` | `doctors/DoctorFormModal` | `doctorsApi` |
| Repair vendors | `VendorsPage` | `vendors/VendorFormModal` | `vendorsApi` |

---

## 4. Form kaise bana hai (3 layer validation)

1. **Type karte waqt:** `FormField` ka `filter` prop (`src/lib/inputFilters.js`), galat akshar aata hi nahi.
2. **Submit par:** zod schema (form file ke upar `const schema = z.object({...})`).
3. **Server:** 422 errors `src/lib/formErrors.js` se seedha us field ke neeche.

Backend ki rule hi asli rule hai; frontend ki rule sirf user ki suvidha ke liye. Dono same rakho.

---

## 5. Kuch badalna ho to kahan

| Badlav | File |
| --- | --- |
| Sidebar mein menu add / hatana / naam / icon / order | `src/config/navItems.jsx` |
| Naya page / URL | Page `src/pages/`, route `src/routes/routes.jsx` (`guarded(...)`), menu `navItems.jsx` |
| Master form mein naya field | `src/componenets/<module>/<Module>FormModal.jsx`: zod schema + `defaultValues` + `<FormField ... />` + submit body. Backend pehle (BACKEND.md section 6) |
| Label / placeholder ka text | Wahi form / page file (`label="..."`) |
| List mein naya column | `src/pages/<Module>Page.jsx` ka `<thead>` + `<tbody>` (backend Resource mein field hona chahiye) |
| Filter / search box | Page file ka `useState` + query params (`useGetXQuery({...})`) |
| Purchase form | `src/pages/PurchaseCreatePage.jsx` |
| Sale form (warranty options 3/6/9/12, AMC, GST preview) | `src/pages/SaleCreatePage.jsx` (`WARRANTY_CHOICES` upar) |
| Repair-in form | `src/pages/RepairInPage.jsx` |
| Demo form (duration 7/10/15, reminders) | `src/pages/DemoCreatePage.jsx`; presets backend `DemoService::defaults()` |
| Demo state badge / "3 days left" text | `src/lib/demos.js` |
| Vendor repair / emergency badges | `src/lib/service.js` |
| List ke tabs / reason wala modal | `componenets/ui/StateTabs.jsx`, `componenets/ui/ReasonModal.jsx` |
| Dashboard ke boxes | `src/pages/Dashboard.jsx` |
| Report ke filters | `src/pages/ReportsPage.jsx` (`FILTERS`) |
| In-stock unit search (sale + demo) | `src/componenets/inventory/InStockUnitPicker.jsx` |
| Pickup mein units chunna | `DispatchFormModal.jsx` (`pickupUnits`), list `MovementDispatches.jsx`, rule `src/lib/dispatch.js` (`COLLECTABLE_FROM`) |
| Delivery form (channel, OTP phones, proof) | `src/componenets/dispatch/DispatchFormModal.jsx` |
| OTP / Verify / Mark collected buttons | `src/componenets/dispatch/DispatchCard.jsx` |
| Deliver / Schedule pickup / Transfer buttons | `src/componenets/dispatch/MovementDispatches.jsx` |
| Status badge ka rang / naam | `src/componenets/inventory/UnitStatusBadge.jsx`; sale delivery badge `src/lib/sales.js` |
| ₹ format, date format | `src/lib/download.js` (`money`, `formatDate`) |
| Kaun sa button kisko dikhe | Page mein `can('...')` |
| Permission checkboxes (Users page) | Backend `/access-options` se aate hain; dikhawat `src/componenets/users/PermissionPicker.jsx` |
| Toast / error messages ka common behaviour | `src/lib/error.js`, `src/lib/axiosBaseQuery.js` |
| Rang, button, input ki common styling | `src/index.css` (`.btn`, `.input`, `.badge-*`, `.card`, `.data-table`) |
| Login / logout flow | `features/auth/authSlice.js`, `src/routes/ProtectedRoutes.jsx` |

Har badlav ke baad:

```bash
npm run lint     # oxlint (purani files ki kuch warnings pehle se hain)
npm run build    # pass hona chahiye
```

---

## 6. Dhyan rakhne wali baatein

- Python / script se `.jsx` edit karo to `encoding='utf-8'` (₹ jaise akshar Windows default mein toot jaate hain).
- PDF (label, invoice, challan) `openFile()` se: axios cookie ke saath blob laata hai, naye tab mein kholta hai.
- Price wali har cheez `can('prices.view')` ke andar.
- `useEffect` ke andar seedha `setState` mat karo (lint warning); value render mein nikaalo ya event handler mein set karo.
- Camera scan sirf `localhost` / https par.
