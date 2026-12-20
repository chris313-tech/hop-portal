import type { ReactNode } from "react";
import { Navigate } from "react-router";
import type { Role } from "../api/types";
import { homeFor, useAuth } from "./AuthContext";

/** Show children only to signed-in users with one of `roles`. */
export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading">Loading…</div>;
  if (!user) return <Navigate to="/signin" replace />;
  if (!roles.includes(user.role)) return <Navigate to={homeFor(user.role)} replace />;
  return <>{children}</>;
}
