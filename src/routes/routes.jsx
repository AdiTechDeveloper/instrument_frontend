import { createBrowserRouter, Navigate } from "react-router-dom";

import GuestRoute from "./GuestsRoutes";
import DashboardPage from "../pages/Dashboard";
import LoginPage from "../pages/LoginPage";
import { ProtectedRoutes } from "./ProtectedRoutes";


export const router = createBrowserRouter([
    {
        element: <GuestRoute />,
        children: [{
            path: "/login",
            element: <LoginPage />
        }],
    },
    {
        element: <ProtectedRoutes/>,
        children: [{ path: '/', element: <DashboardPage /> }],
    },
    { path: '*', element: <Navigate to="/" replace /> },
])
