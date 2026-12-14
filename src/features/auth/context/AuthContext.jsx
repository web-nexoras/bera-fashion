"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { getSession, logout as logoutRequest, signin, signup } from "@/api/auth.js";
import { normalizeUserRole } from "@/lib/roles";

/** @type {import("react").Context<any>} */
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUserState] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const setUser = useCallback((nextUser) => {
    setUserState((current) => normalizeUserRole(
      typeof nextUser === "function" ? nextUser(current) : nextUser,
    ));
  }, []);

  const refresh = useCallback(async () => {
    try {
      const response = await getSession();
      setUser(response.data?.user ?? null);
    } catch {
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, [setUser]);

  useEffect(() => {
    let active = true;
    getSession()
      .then((response) => {
        if (active) setUser(response.data?.user ?? null);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [setUser]);

  const authenticate = useCallback(async (request) => {
    const response = await request;
    const nextUser = normalizeUserRole(response.data?.user ?? null);
    if (response.success) setUser(nextUser);
    return { ok: Boolean(response.success), message: response.message, user: nextUser };
  }, [setUser]);

  const login = useCallback((email, password) => authenticate(signin({ email, password })), [authenticate]);
  const register = useCallback((input) => authenticate(signup(input)), [authenticate]);

  const logout = useCallback(async () => {
    await logoutRequest();
    setUser(null);
  }, [setUser]);

  const value = useMemo(() => ({
    user,
    isAuthenticated: Boolean(user),
    isLoading,
    login,
    register,
    logout,
    refresh,
    setUser,
  }), [user, isLoading, login, register, logout, refresh, setUser]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
