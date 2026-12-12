import { createBrowserRouter, Navigate } from "react-router-dom";
import { ProtectedRoutes } from "./ProtectedRoutes";
import GuestRoute from "./GuestsRoutes";
import AppLayout from "../componenets/layout/AppLayout";
import LoginPage from "../pages/LoginPage";
import DashboardPage from "../pages/Dashboard";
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

export const router = createBrowserRouter([
  {
    element: <GuestRoute />,
    children: [
      { path: "/login", element: <LoginPage /> },
      { path: "/forgot-password", element: <ForgotPasswordPage /> },
    ],
  },

  // Public: GuestRoute ke bahar, taaki email ka link hamesha khule
  { path: "/reset-password", element: <ResetPasswordPage /> },
  {
    element: <ProtectedRoutes />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { path: "/", element: <DashboardPage /> },
          // Ye placeholders hain, asli pages aage ke steps mein banenge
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
        ],
      },
    ],
  },
  { path: "*", element: <Navigate to="/" replace /> },
]);
