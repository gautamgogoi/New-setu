"use client";

import * as React from "react";
import { api, setToken, getToken } from "@/lib/api";

export type Role = { id: number; slug: string; label: string };

export type SessionUser = {
  id: number;
  uid: string;
  name: string;
  email: string;
  mobile: string | null;
  status: string;
  state: string | null;
  district: string | null;
  role: Role | null;
  permissions: string[];
  partner?: { id: number; partner_code: string; business_name: string; centre_type: string } | null;
  field_agent?: { id: number; agent_code: string } | null;
};

type AuthContextValue = {
  user: SessionUser | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<SessionUser>;
  register: (payload: Record<string, unknown>) => Promise<SessionUser>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
  can: (permission: string) => boolean;
  hasRole: (...slugs: string[]) => boolean;
};

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<SessionUser | null>(null);
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    if (!getToken()) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const data = await api<{ user: SessionUser }>("/auth/me");
      setUser(data.user);
    } catch {
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      void load();
    });
  }, [load]);

  const signIn = React.useCallback(async (email: string, password: string) => {
    const data = await api<{ token: string; user: SessionUser }>("/auth/login", {
      method: "POST",
      auth: false,
      body: { email, password },
    });
    setToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const register = React.useCallback(async (payload: Record<string, unknown>) => {
    const data = await api<{ token: string; user: SessionUser }>("/auth/register", {
      method: "POST",
      auth: false,
      body: payload,
    });
    setToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const signOut = React.useCallback(async () => {
    try {
      await api("/auth/logout", { method: "POST" });
    } finally {
      setToken(null);
      setUser(null);
    }
  }, []);

  const value = React.useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      signIn,
      register,
      signOut,
      refresh: load,
      can: (permission: string) =>
        user?.role?.slug === "super_admin" || (user?.permissions ?? []).includes(permission),
      hasRole: (...slugs: string[]) =>
        user?.role?.slug === "super_admin" || (!!user?.role && slugs.includes(user.role.slug)),
    }),
    [user, loading, signIn, register, signOut, load],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

export function dashboardPathFor(role?: string | null): string {
  switch (role) {
    case "super_admin":
    case "admin_staff":
    case "finance_manager":
      return "/dashboard/admin";
    case "relationship_manager":
      return "/dashboard/rm";
    case "master_distributor":
      return "/dashboard/master-distributor";
    case "distributor":
      return "/dashboard/distributor";
    case "field_agent":
      return "/dashboard/field-agent";
    case "retail_partner":
      return "/dashboard/partner";
    default:
      return "/dashboard/partner";
  }
}
