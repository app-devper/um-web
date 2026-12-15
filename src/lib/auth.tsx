"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import api, { serverUnavailable, sessionRefused } from "@/lib/api";
import type { LoginRequest, LoginResponse, User, PasskeyOptions } from "@/types";
import { keepAliveTick } from "@/lib/keep-alive";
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
  /** A stored session could not be checked because UM was unreachable; restoreSession tries again. */
  restoreFailed: boolean;
  restoreSession: () => Promise<void>;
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
  const [restoreFailed, setRestoreFailed] = useState(false);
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
      const result = await keepAliveTick(
        async () => (await api.get<LoginResponse>("/auth/keep-alive")).data.accessToken,
        () => sessionStorage.getItem("accessToken")
      );
      if (result.kind === "renewed") {
        sessionStorage.setItem("accessToken", result.token);
        setToken(result.token);
      } else if (result.kind === "refused") {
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
    } catch (err) {
      // The session still stands unless UM refused it; keep showing the user we have.
      if (sessionRefused(err)) setUser(null);
    }
  }, [fetchCurrentUser]);

  const startSession = useCallback(
    async (accessToken: string) => {
      sessionStorage.setItem("accessToken", accessToken);
      try {
        await fetchCurrentUser();
      } catch (err) {
        if (serverUnavailable(err)) {
          // Signed in, but the user could not be loaded: the dashboard offers a retry.
          setRestoreFailed(true);
          router.push("/");
          return;
        }
        sessionStorage.removeItem("accessToken");
        setToken(null);
        setUser(null);
        throw new Error("failed to bootstrap user");
      }
      setToken(accessToken);
      setRestoreFailed(false);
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
    clearKeepAlive();
    try {
      await api.post("/auth/logout");
    } catch {
      // ignore
    }
    sessionStorage.removeItem("accessToken");
    setToken(null);
    setUser(null);
    setRestoreFailed(false);
    router.push("/login");
  }, [clearKeepAlive, router]);

  const restoreSession = useCallback(async () => {
    const stored = sessionStorage.getItem("accessToken");
    if (!stored) {
      setRestoreFailed(false);
      return;
    }
    // A sign-in or a sign-out while this runs must win over its answer.
    const changed = () => sessionStorage.getItem("accessToken") !== stored;
    try {
      const res = await api.get<User>("/user/info");
      if (changed()) return;
      setToken(stored);
      setUser(res.data);
      setRestoreFailed(false);
      startKeepAlive();
    } catch (err) {
      if (changed()) {
        // Gone means signed out, or refused with a 401 (api.ts removed it).
        if (!sessionStorage.getItem("accessToken")) setRestoreFailed(false);
        return;
      }
      if (serverUnavailable(err)) {
        // The token may still be good, so keep it and offer a retry.
        setRestoreFailed(true);
        return;
      }
      sessionStorage.removeItem("accessToken");
      setRestoreFailed(false);
    }
  }, [startKeepAlive]);

  useEffect(() => {
    Promise.resolve()
      .then(restoreSession)
      .finally(() => setIsLoading(false));
    return () => clearKeepAlive();
  }, [restoreSession, clearKeepAlive]);

  return (
    <AuthContext.Provider value={{ token, user, login, loginWithPasskey, logout, refreshUser, isLoading, restoreFailed, restoreSession }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
