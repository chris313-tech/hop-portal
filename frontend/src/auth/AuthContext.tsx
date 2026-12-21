import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api, setToken, getToken } from "../api/client";
import type { AuthResponse, Gender, Role, User } from "../api/types";

export interface SignupData { full_name: string; phone: string; gender: Gender; pin: string }

export interface AuthValue {
  user: User | null;
  loading: boolean;
  login(phone: string, pin: string): Promise<User>;
  signup(data: SignupData): Promise<User>;
  logout(): void;
  refresh(): Promise<void>;
  setUser(user: User): void;
}

export const AuthContext = createContext<AuthValue | null>(null);

export function useAuth(): AuthValue {
  const v = useContext(AuthContext);
  if (!v) throw new Error("useAuth must be used inside <AuthProvider>");
  return v;
}

/** Where each role lands after signing in. */
/** Everyone, admins and the manager too, opens on the big Present page. */
export function homeFor(_role: Role): string {
  return "/home";
}

/** Where an admin's or the manager's own tools start. */
export function toolsFor(role: Role): string | null {
  return role === "manager" ? "/manager" : role === "admin" ? "/admin/videos" : null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(!!getToken());

  const refresh = useCallback(async () => {
    if (!getToken()) { setUser(null); setLoading(false); return; }
    try {
      setUser(await api<User>("/auth/me"));
    } catch {
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const finish = (r: AuthResponse) => { setToken(r.token); setUser(r.user); return r.user; };

  const value: AuthValue = {
    user, loading, refresh, setUser,
    login: async (phone, pin) => finish(await api<AuthResponse>("/auth/login", { method: "POST", body: { phone, pin } })),
    signup: async (data) => finish(await api<AuthResponse>("/auth/signup", { method: "POST", body: data })),
    logout: () => { setToken(null); setUser(null); },
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
