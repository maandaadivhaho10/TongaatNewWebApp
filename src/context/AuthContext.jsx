
import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";

import api, {
  setAccessToken,
} from "../API/axiosInstance";

import {
  connectChatSocket,
  disconnectChatSocket,
} from "../API/chatSocket";

// ======================================================
// AUTH CONTEXT
// ======================================================

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  // ====================================================
  // RESTORE SESSION
  // ====================================================

  const restoreSession = useCallback(async () => {
    try {
      const response = await api.post("/auth/refresh");

      const newToken = response.data.token;
      const restoredUser = response.data.user;

      if (!newToken || !restoredUser) {
        throw new Error("Invalid refresh response");
      }

      setAccessToken(newToken);
      setToken(newToken);
      setUser(restoredUser);

    } catch (error) {
      console.error(
        "Session restoration failed:",
        error.response?.data || error.message
      );

      setAccessToken(null);
      setToken(null);
      setUser(null);

      disconnectChatSocket();

    } finally {
      setLoading(false);
    }
  }, []);

  // ====================================================
  // RESTORE SESSION WHEN APPLICATION LOADS
  // ====================================================

  useEffect(() => {
    restoreSession();
  }, [restoreSession]);

  // ====================================================
  // NORMAL EMAIL/PASSWORD LOGIN
  // ====================================================

  const login = async (email, password) => {
    const response = await api.post("/auth/login", {
      email,
      password,
    });

    const {
      token: newToken,
      user: loggedInUser,
    } = response.data.data;

    if (!newToken || !loggedInUser) {
      throw new Error("Invalid login response");
    }

    setAccessToken(newToken);
    setToken(newToken);
    setUser(loggedInUser);

    return loggedInUser;
  };

  // ====================================================
  // GOOGLE LOGIN
  // ====================================================

  const googleLogin = async (credential) => {
    if (!credential) {
      throw new Error("Google credential is required.");
    }

    const response = await api.post("/auth/google", {
      credential,
    });

    const {
      token: newToken,
      user: loggedInUser,
    } = response.data.data || {};

    if (!newToken || !loggedInUser) {
      throw new Error("Invalid Google login response.");
    }

    setAccessToken(newToken);
    setToken(newToken);
    setUser(loggedInUser);

    return loggedInUser;
  };

  // ====================================================
  // LOGOUT
  // ====================================================

  const logout = async () => {
    try {
      await api.post("/auth/logout");

    } catch (error) {
      console.error(
        "Logout request failed:",
        error.response?.data || error.message
      );

    } finally {
      disconnectChatSocket();

      setAccessToken(null);
      setToken(null);
      setUser(null);
    }
  };

  // ====================================================
  // SOCKET.IO CONNECTION
  // ====================================================

  useEffect(() => {
    if (token) {
      console.log("Connecting chat socket using authenticated token");

      connectChatSocket(token);
    } else {
      disconnectChatSocket();
    }

    // IMPORTANT:
    // Do not disconnect in the effect cleanup.
    // This is a shared socket instance.
    // Logout and session expiration handle disconnection.
  }, [token]);

  // ====================================================
  // HANDLE AUTOMATIC TOKEN REFRESH
  // ====================================================

  useEffect(() => {
    const handleTokenRefreshed = (event) => {
      const newToken = event.detail?.token;
      const refreshedUser = event.detail?.user;

      if (!newToken) return;

      setAccessToken(newToken);
      setToken(newToken);

      if (refreshedUser) {
        setUser(refreshedUser);
      }
    };

    // ==================================================
    // HANDLE EXPIRED SESSION
    // ==================================================

    const handleSessionExpired = () => {
      disconnectChatSocket();

      setAccessToken(null);
      setToken(null);
      setUser(null);
    };

    window.addEventListener(
      "auth:refreshed",
      handleTokenRefreshed
    );

    window.addEventListener(
      "auth:expired",
      handleSessionExpired
    );

    return () => {
      window.removeEventListener(
        "auth:refreshed",
        handleTokenRefreshed
      );

      window.removeEventListener(
        "auth:expired",
        handleSessionExpired
      );
    };
  }, []);

  // ====================================================
  // AUTH CONTEXT PROVIDER
  // ====================================================

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(user && token),
        login,
        googleLogin,
        logout,
        restoreSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// ======================================================
// CUSTOM AUTH HOOK
// ======================================================

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth must be used inside AuthProvider"
    );
  }

  return context;
}
