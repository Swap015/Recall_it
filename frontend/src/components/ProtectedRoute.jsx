import { Suspense } from "react";
import { Navigate, Outlet } from "react-router";
import { useAuth } from "../context/useAuth";
import SessionLoader from "./SessionLoader";

function ProtectedRoute() {
  const { user, loading, authError, checkAuth } = useAuth();

  // Wait until authentication check finishes
  if (loading) {
    return <SessionLoader />;
  }

  if (authError) {
      return (
          <main className="grid min-h-screen place-content-center gap-4 p-6 text-center">
              <h1 className="text-2xl font-semibold">Unable to connect to RecallIt</h1>
              <p role="alert">We couldn’t check your session. The server may still be starting.</p>
              <button
                  type="button"
                  onClick={checkAuth}
                  className="rounded-lg bg-indigo-600 px-6 py-3 text-white"
              >
                  Try again
              </button>
          </main>
      );
  }

  // If user is not logged in, redirect to login
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // If user is logged in, show the requested page
  return (
    <Suspense fallback={<SessionLoader />}>
      <Outlet />
    </Suspense>
  );
}

export default ProtectedRoute;