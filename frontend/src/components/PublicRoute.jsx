import { Navigate, Outlet } from "react-router";
import { useAuth } from "../context/useAuth";

function PublicRoute() {
    const { user } = useAuth();

    // Public forms remain usable while the server checks the session.
    return user ? <Navigate to="/dashboard" replace /> : <Outlet />;
}

export default PublicRoute;
