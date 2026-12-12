
import {
    useCallback,
    useEffect,
    useRef,
    useState,
} from "react";

import AuthContext from "./authContext";
import api from "../services/api";

const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    const authVersion = useRef(0);

    // ==========================================
    // CHECK AUTHENTICATION
    // ==========================================

    const checkAuth = useCallback(async () => {
        const currentVersion = ++authVersion.current;

        setLoading(true);

        try {
            const response = await api.get("/auth/me");

            if (currentVersion === authVersion.current) {
                setUser(response.data.user);
            }
        } catch (error) {
            if (currentVersion !== authVersion.current) {
                return;
            }

            if (error.response?.status === 401) {
                setUser(null);
            } else {
                console.error(
                    "Authentication check failed:",
                    error.message
                );
            }
        } finally {
            if (currentVersion === authVersion.current) {
                setLoading(false);
            }
        }
    }, []);

    // ==========================================
    // HANDLE EXPIRED SESSION
    // ==========================================

    useEffect(() => {
        const handleSessionExpired = () => {
            authVersion.current += 1;

            setUser(null);
            setLoading(false);
        };

        window.addEventListener(
            "session-expired",
            handleSessionExpired
        );

        return () => {
            window.removeEventListener(
                "session-expired",
                handleSessionExpired
            );
        };
    }, []);

    // ==========================================
    // LOGOUT USER
    // ==========================================

    const logout = async () => {
        try {
            // Backend revokes the refresh token
            // and clears both authentication cookies.
            await api.post("/auth/logout");

            authVersion.current += 1;

            setUser(null);
            setLoading(false);
        } catch (error) {
            console.error("Logout failed:", error.message);

            throw error;
        }
    };

    // ==========================================
    // CHECK SESSION ON APPLICATION START
    // ==========================================

    useEffect(() => {
        checkAuth();

        return () => {
            authVersion.current += 1;
        };
    }, [checkAuth]);

    // ==========================================
    // AUTH CONTEXT PROVIDER
    // ==========================================

    return (
        <AuthContext.Provider
            value={{
                user,
                setUser,
                loading,
                checkAuth,
                logout,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
};

export default AuthProvider;
