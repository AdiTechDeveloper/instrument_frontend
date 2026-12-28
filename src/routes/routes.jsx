import { createBrowserRouter } from "react-router-dom";
import { ProtectedRoutes } from "./ProtectedRoutes";
import GuestRoute from "./GuestsRoutes";
import AppLayout from "../componenets/layout/AppLayout";
import LoginPage from "../pages/LoginPage";
import DashboardPage from "../pages/Dashboard";
import AiChatPage from "../pages/AiChatPage";
import ProfilePage from "../pages/ProfilePage";
import ChangePasswordPage from "../pages/ChangePasswordPage";
import RequirePermission from "./RequirePermission";
import ManufacturersPage from "../pages/ManufacturersPage";
import CategoriesPage from "../pages/CategoriesPage";
import SubcategoriesPage from "../pages/SubcategoriesPage";
import ProductsPage from "../pages/ProductsPage";
import HospitalsPage from "../pages/HospitalsPage";
import DoctorsPage from "../pages/DoctorsPage";
import UsersPage from "../pages/UsersPage";
import VendorsPage from "../pages/VendorsPage";
import SettingsPage from "../pages/SettingsPage";
import ForgotPasswordPage from "../pages/ForgotPasswordPage";
import ResetPasswordPage from "../pages/ResetPasswordPage";
import PurchasesPage from "../pages/PurchasesPage";
import PurchaseCreatePage from "../pages/PurchaseCreatePage";
import PurchaseDetailPage from "../pages/PurchaseDetailPage";
import StockPage from "../pages/StockPage";
import UnitDetailPage from "../pages/UnitDetailPage";
import RepairsPage from "../pages/RepairsPage";
import RepairInPage from "../pages/RepairInPage";
import RepairDetailPage from "../pages/RepairDetailPage";
import DispatchesPage from "../pages/DispatchesPage";
import MovementPage from "../pages/MovementPage";
import MyJobsPage from "../pages/MyJobsPage";
import MyJobPage from "../pages/MyJobPage";
import ScanPage from "../pages/ScanPage";
import SalesPage from "../pages/SalesPage";
import AmcPage from "../pages/AmcPage";
import SaleCreatePage from "../pages/SaleCreatePage";
import BuybackNewPage from "../pages/BuybackNewPage";
import SaleDetailPage from "../pages/SaleDetailPage";
import DemosPage from "../pages/DemosPage";
import DemoCreatePage from "../pages/DemoCreatePage";
import DemoDetailPage from "../pages/DemoDetailPage";
import DemoConvertPage from "../pages/DemoConvertPage";
import VendorRepairsPage from "../pages/VendorRepairsPage";
import VendorRepairCreatePage from "../pages/VendorRepairCreatePage";
import VendorRepairDetailPage from "../pages/VendorRepairDetailPage";
import StandbyPage from "../pages/StandbyPage";
import StandbyCreatePage from "../pages/StandbyCreatePage";
import StandbyDetailPage from "../pages/StandbyDetailPage";
import StandbyKeepPage from "../pages/StandbyKeepPage";
import EmergenciesPage from "../pages/EmergenciesPage";
import EmergencyCreatePage from "../pages/EmergencyCreatePage";
import EmergencyDetailPage from "../pages/EmergencyDetailPage";
import EmergencyConvertPage from "../pages/EmergencyConvertPage";
import MessageTemplatesPage from "../pages/MessageTemplatesPage";
import MessageLogPage from "../pages/MessageLogPage";
import ReportsPage from "../pages/ReportsPage";
import NotFoundPage from "../pages/NotFoundPage";
import { RouteError } from "../componenets/layout/ErrorBoundary";

// Small helper: a route with a permission check
const guarded = (path, permission, element) => ({
  path,
  element: <RequirePermission permission={permission}>{element}</RequirePermission>,
});

export const router = createBrowserRouter([
  {
    element: <GuestRoute />,
    children: [
      { path: "/login", element: <LoginPage /> },
      { path: "/forgot-password", element: <ForgotPasswordPage /> },
    ],
  },

  // Public: outside GuestRoute, so the email link always opens
  { path: "/reset-password", element: <ResetPasswordPage /> },
  {
    element: <ProtectedRoutes />,
    children: [
      {
        element: <AppLayout />,
        errorElement: <RouteError />,
        children: [
          { path: "/", element: <DashboardPage /> },
          // AI assistant (Gemini): super admin only
          { path: "/ai", element: <RequirePermission superAdmin><AiChatPage /></RequirePermission> },
          { path: "/ai/:id", element: <RequirePermission superAdmin><AiChatPage /></RequirePermission> },
          // These are placeholders; the real pages come in later steps
          {
            path: "/manufacturers",
            element: (
              <RequirePermission permission="manufacturers.view">
                <ManufacturersPage />
              </RequirePermission>
            ),
          },
          {
            path: "/categories",
            element: (
              <RequirePermission permission="categories.view">
                <CategoriesPage />
              </RequirePermission>
            ),
          },
          {
            path: "/subcategories",
            element: (
              <RequirePermission permission="subcategories.view">
                <SubcategoriesPage />
              </RequirePermission>
            ),
          },
          {
            path: "/products",
            element: (
              <RequirePermission permission="products.view">
                <ProductsPage />
              </RequirePermission>
            ),
          },
          {
            path: "/hospitals",
            element: (
              <RequirePermission permission="hospitals.view">
                <HospitalsPage />
              </RequirePermission>
            ),
          },
          {
            path: "/doctors",
            element: (
              <RequirePermission permission="doctors.view">
                <DoctorsPage />
              </RequirePermission>
            ),
          },
          {
            path: "/vendors",
            element: (
              <RequirePermission permission="vendors.view">
                <VendorsPage />
              </RequirePermission>
            ),
          },
          // Inventory (M4)
          guarded("/purchases", "purchases.view", <PurchasesPage />),
          guarded("/purchases/new", "purchases.create", <PurchaseCreatePage />),
          guarded("/purchases/:id", "purchases.view", <PurchaseDetailPage />),
          // Inside the Stock page each tab checks its own permission
          guarded("/stock", ["units.view", "stock.view"], <StockPage />),
          guarded("/units/:id", "units.view", <UnitDetailPage />),
          guarded("/repairs", "repairs.view", <RepairsPage />),
          guarded("/repairs/new", "repairs.create", <RepairInPage />),
          guarded("/repairs/:id", "repairs.view", <RepairDetailPage />),

          // Dispatch, OTP, scan (M5). My jobs: any signed-in user (who has work assigned)
          { path: "/my-jobs", element: <MyJobsPage /> },
          { path: "/my-jobs/:id", element: <MyJobPage /> },
          guarded("/scan", "units.scan", <ScanPage />),
          guarded("/dispatches", "dispatches.view", <DispatchesPage />),
          guarded("/movements/:id", "dispatches.view", <MovementPage />),

          // Sales + invoices (M6). Creating a sale also needs prices.view (the page checks it)
          guarded("/sales", "sales.view", <SalesPage key="sales" />),
          guarded("/sales/new", "sales.create", <SaleCreatePage />),
          guarded("/sales/:id", "sales.view", <SaleDetailPage />),
          // Same list, own menu entries: challans waiting for their bill, buyback sales
          guarded("/challans", "sales.view", <SalesPage key="challans" kind="challans" />),
          guarded("/buybacks", "sales.view", <SalesPage key="buybacks" kind="buybacks" />),
          guarded("/buybacks/new", "sales.create", <BuybackNewPage />),
          guarded("/amc", "sales.view", <AmcPage />),

          // Demos (M7). The new demo / convert pages check prices.view themselves
          guarded("/demos", "demos.view", <DemosPage />),
          guarded("/demos/new", "demos.create", <DemoCreatePage />),
          guarded("/demos/:id", "demos.view", <DemoDetailPage />),
          guarded("/demos/:id/convert", "demos.update", <DemoConvertPage />),

          // Vendor repairs, standby, emergency (M8)
          guarded("/vendor-repairs", "repairs.view", <VendorRepairsPage />),
          guarded("/vendor-repairs/new", "repairs.create", <VendorRepairCreatePage />),
          guarded("/vendor-repairs/:id", "repairs.view", <VendorRepairDetailPage />),
          guarded("/standby", "standby.view", <StandbyPage />),
          guarded("/standby/new", "standby.create", <StandbyCreatePage />),
          guarded("/standby/:id", "standby.view", <StandbyDetailPage />),
          guarded("/standby/:id/keep", "standby.update", <StandbyKeepPage />),
          guarded("/emergencies", "emergencies.view", <EmergenciesPage />),
          guarded("/emergencies/new", "emergencies.create", <EmergencyCreatePage />),
          guarded("/emergencies/:id", "emergencies.view", <EmergencyDetailPage />),
          guarded("/emergencies/:id/convert", "emergencies.update", <EmergencyConvertPage />),

          // Messages (M9)
          guarded("/message-templates", "settings.view", <MessageTemplatesPage />),
          guarded("/message-log", "settings.view", <MessageLogPage />),

          // Reports (M10)
          guarded("/reports", "reports.view", <ReportsPage />),

          {
            path: "/settings",
            element: (
              <RequirePermission permission="settings.view">
                <SettingsPage />
              </RequirePermission>
            ),
          },
          {
            path: "/users",
            element: (
              <RequirePermission permission="users.view">
                <UsersPage />
              </RequirePermission>
            ),
          },

          { path: "/profile", element: <ProfilePage /> },
          { path: "/change-password", element: <ChangePasswordPage /> },

          // Any wrong URL (signed in): 404 page
          { path: "*", element: <NotFoundPage /> },
        ],
      },
    ],
  },
]);
