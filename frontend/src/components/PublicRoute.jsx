import { Navigate, Outlet } from "react-router";
import { useAuth } from "../context/useAuth";

export default function PublicRoute() {
    const { user, authError, checkAuth } = useAuth();

    if (user) return <Navigate to="/dashboard" replace />;

    return (
        <>
            {authError && (
                <div role="alert" className="bg-amber-50 p-3 text-center text-sm text-amber-900">
                    We couldn’t check your session. You can still sign in or{" "}
                    <button type="button" className="underline" onClick={checkAuth}>
                        try again
                    </button>.
                </div>
            )}
            <Outlet />
        </>
    );
}
