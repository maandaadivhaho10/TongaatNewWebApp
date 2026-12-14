import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import api, { setAccessToken, refreshSession, isSessionOver } from "../API/axiosInstance";
import { connectChatSocket, disconnectChatSocket } from "../API/chatSocket";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    disconnectChatSocket();
    setAccessToken(null);
    setToken(null);
    setUser(null);
  }, []);

  const saveSession = (newToken, newUser) => {
    setAccessToken(newToken);
    setToken(newToken);
    setUser(newUser);
  };

  // RESTORE SESSION
  const restoreSession = useCallback(async () => {
    try {
      const data = await refreshSession();
      if (!data.user) throw new Error("Invalid refresh response");

      setToken(data.token);
      setUser(data.user);
    } catch (error) {
      console.error("Session restoration failed:", error.response?.data || error.message);

      // Only log out when the server says the session is over.
      if (isSessionOver(error)) clearSession();
    } finally {
      setLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    restoreSession();
  }, [restoreSession]);

  // EMAIL/PASSWORD LOGIN
  const login = async (email, password) => {
    const response = await api.post("/auth/login", { email, password });
    const { token: newToken, user: loggedInUser } = response.data.data || {};

    if (!newToken || !loggedInUser) throw new Error("Invalid login response");

    saveSession(newToken, loggedInUser);
    return loggedInUser;
  };

  // GOOGLE LOGIN
  const googleLogin = async (credential) => {
    if (!credential) throw new Error("Google credential is required.");

    const response = await api.post("/auth/google", { credential });
    const { token: newToken, user: loggedInUser } = response.data.data || {};

    if (!newToken || !loggedInUser) throw new Error("Invalid Google login response.");

    saveSession(newToken, loggedInUser);
    return loggedInUser;
  };

  // LOGOUT
  const logout = async () => {
    try {
      await api.post("/auth/logout");
    } catch (error) {
      console.error("Logout request failed:", error.response?.data || error.message);
    } finally {
      clearSession();
    }
  };

  // SOCKET.IO CONNECTION
  // No cleanup on purpose: this is a shared socket instance.
  useEffect(() => {
    if (token) {
      console.log("Connecting chat socket using authenticated token");
      connectChatSocket(token);
    } else {
      disconnectChatSocket();
    }
  }, [token]);

  // AUTOMATIC TOKEN REFRESH AND EXPIRED SESSION
  useEffect(() => {
    const handleTokenRefreshed = (event) => {
      const newToken = event.detail?.token;
      const refreshedUser = event.detail?.user;
      if (!newToken) return;

      setAccessToken(newToken);
      setToken(newToken);
      if (refreshedUser) setUser(refreshedUser);
    };

    window.addEventListener("auth:refreshed", handleTokenRefreshed);
    window.addEventListener("auth:expired", clearSession);

    return () => {
      window.removeEventListener("auth:refreshed", handleTokenRefreshed);
      window.removeEventListener("auth:expired", clearSession);
    };
  }, [clearSession]);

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

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}