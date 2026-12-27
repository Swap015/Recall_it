import { useCallback, useEffect, useRef, useState } from "react";
import AuthContext from "./authContext";
import api, { sessionChanged } from "../services/api";

const SESSION_LIMIT_MS = 15000;

export default function AuthProvider({ children }) {
    const [user, updateUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [authError, setAuthError] = useState(false);
    const active = useRef(null);

    const cancelCheck = useCallback(() => {
        const check = active.current;
        if (!check) return;
        active.current = null;
        clearTimeout(check.timer);
        check.controller.abort();
    }, []);

    const setUser = useCallback((value) => {
        cancelCheck();
        sessionChanged();
        updateUser(value);
        setAuthError(false);
        setLoading(false);
    }, [cancelCheck]);

    const checkAuth = useCallback(async () => {
        cancelCheck();
        setAuthError(false);
        setLoading(true);

        const check = { controller: new AbortController() };
        active.current = check;

        // Limit the entire session check, including any refresh and retry.
        check.timer = setTimeout(() => {
            if (active.current !== check) return;
            cancelCheck();
            setAuthError(true);
            setLoading(false);
        }, SESSION_LIMIT_MS);

        try {
            const { data } = await api.get("/auth/me", {
                signal: check.controller.signal,
                timeout: SESSION_LIMIT_MS,
            });
            if (active.current !== check) return;
            if (data?.user?.id) updateUser(data.user);
            else setAuthError(true);
        } catch (error) {
            if (active.current !== check) return;
            if (error.response?.status === 401) updateUser(null);
            else setAuthError(true);
        } finally {
            clearTimeout(check.timer);
            if (active.current === check) {
                active.current = null;
                setLoading(false);
            }
        }
    }, [cancelCheck]);

    const logout = useCallback(async () => {
        await api.post("/auth/logout", {}, { timeout: 15000 });
        setUser(null);
    }, [setUser]);

    useEffect(() => {
        const onExpiry = () => {
            cancelCheck();
            updateUser(null);
            setLoading(false);
            setAuthError(false);
        };
        window.addEventListener("session-expired", onExpiry);
        // Skip the initial request if the provider unmounts before it starts.
        let mounted = true;
        queueMicrotask(() => {
            if (mounted) void checkAuth();
        });
        return () => {
            mounted = false;
            window.removeEventListener("session-expired", onExpiry);
            cancelCheck();
        };
    }, [cancelCheck, checkAuth]);

    return (
        <AuthContext.Provider value={{ user, setUser, loading, authError, checkAuth, logout }}>
            {children}
        </AuthContext.Provider>
    );
}
