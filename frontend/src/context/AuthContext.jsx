
import React, {
  createContext,
  useContext,
  useState,
  useEffect,
} from "react";

import { authApi } from "../modules/battery/api/batteryOperationsApi";

const AuthContext = createContext(null);

const TOKEN_KEY = "battery-operations-access-token";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);

    if (!token) {
      setLoading(false);
      return;
    }

    // Restore stored login state.
    // The token will be validated by the backend on protected requests.
    const storedUser = localStorage.getItem("battery-operations-user");

    if (storedUser) {
      try {
        setUser(JSON.parse(storedUser));
      } catch {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem("battery-operations-user");
      }
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }

    setLoading(false);
  }, []);

  const login = async (loginId, password) => {
    const response = await authApi.login({ loginId, password });

    if (!response.success || !response.accessToken) {
      throw new Error(response.message || "Login failed.");
    }

    localStorage.setItem(TOKEN_KEY, response.accessToken);
    localStorage.setItem(
      "battery-operations-user",
      JSON.stringify(response.user)
    );

    setUser(response.user);

    return response;
  };

  const logout = async () => {
    try {
      if (localStorage.getItem(TOKEN_KEY)) {
        await authApi.logout();
      }
    } finally {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem("battery-operations-user");
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }

  return context;
}
