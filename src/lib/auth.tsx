"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import api, { sessionRefused } from "@/lib/api";
import type { LoginRequest, LoginResponse, User, PasskeyOptions } from "@/types";
import { getPasskey, type PasskeyRequest } from "@/lib/passkey";
import { useRouter } from "next/navigation";

interface AuthContextType {
  token: string | null;
  user: User | null;
  login: (req: LoginRequest) => Promise<void>;
  loginWithPasskey: (system: string, request?: PasskeyLogin) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  isLoading: boolean;
}

/** A passkey login: how to prompt, and the username typed on the form when the passkey answers. */
export interface PasskeyLogin extends PasskeyRequest {
  /** Read when the passkey answers; UM refuses a passkey that belongs to a different account. */
  typedUsername?: () => string;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const keepAliveRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const router = useRouter();

  const clearKeepAlive = useCallback(() => {
    if (keepAliveRef.current) {
      clearInterval(keepAliveRef.current);
      keepAliveRef.current = null;
    }
  }, []);

  const startKeepAlive = useCallback(() => {
    clearKeepAlive();
    keepAliveRef.current = setInterval(async () => {
      try {
        const res = await api.get<LoginResponse>("/auth/keep-alive");
        const newToken = res.data.accessToken;
        sessionStorage.setItem("accessToken", newToken);
        setToken(newToken);
      } catch (err) {
        // Only a refused session ends it; after a network blip or a 5xx the token
        // is still valid and the next tick tries again.
        if (!sessionRefused(err)) return;
        clearKeepAlive();
        sessionStorage.removeItem("accessToken");
        setToken(null);
        setUser(null);
      }
    }, 4 * 60 * 1000); // every 4 minutes
  }, [clearKeepAlive]);

  const fetchCurrentUser = useCallback(async () => {
    const res = await api.get<User>("/user/info");
    setUser(res.data);
    return res.data;
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      await fetchCurrentUser();
    } catch {
      setUser(null);
    }
  }, [fetchCurrentUser]);

  const startSession = useCallback(
    async (accessToken: string) => {
      sessionStorage.setItem("accessToken", accessToken);
      setToken(accessToken);
      try {
        await fetchCurrentUser();
      } catch {
        sessionStorage.removeItem("accessToken");
        setToken(null);
        setUser(null);
        throw new Error("failed to bootstrap user");
      }
      startKeepAlive();
      router.push("/");
    },
    [fetchCurrentUser, startKeepAlive, router]
  );

  const login = useCallback(
    async (req: LoginRequest) => {
      const res = await api.post<LoginResponse>("/auth/login", req);
      await startSession(res.data.accessToken);
    },
    [startSession]
  );

  const loginWithPasskey = useCallback(
    async (system: string, request: PasskeyLogin = {}) => {
      const options = await api.post<PasskeyOptions>("/auth/passkey/login/options", { system });
      const credential = await getPasskey(options.data, request);
      const username = request.typedUsername?.().trim();
      const res = await api.post<LoginResponse>("/auth/passkey/login", {
        ceremonyId: options.data.ceremonyId,
        credential,
        ...(username ? { username } : {}),
      });
      await startSession(res.data.accessToken);
    },
    [startSession]
  );

  const logout = useCallback(async () => {
    try {
      await api.post("/auth/logout");
    } catch {
      // ignore
    }
    clearKeepAlive();
    sessionStorage.removeItem("accessToken");
    setToken(null);
    setUser(null);
    router.push("/login");
  }, [clearKeepAlive, router]);

  useEffect(() => {
    const restoreSession = async () => {
      const stored = sessionStorage.getItem("accessToken");
      if (!stored) return null;
      const res = await api.get<User>("/user/info");
      return { stored, user: res.data };
    };
    restoreSession()
      .then((session) => {
        if (session) {
          setToken(session.stored);
          setUser(session.user);
          startKeepAlive();
        }
      })
      .catch(() => {
        sessionStorage.removeItem("accessToken");
        setToken(null);
        setUser(null);
      })
      .finally(() => setIsLoading(false));
    return () => clearKeepAlive();
  }, [startKeepAlive, clearKeepAlive]);

  return (
    <AuthContext.Provider value={{ token, user, login, loginWithPasskey, logout, refreshUser, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
