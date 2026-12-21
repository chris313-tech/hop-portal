import type { ReactNode } from "react";
import { NavLink, useNavigate } from "react-router";
import { useAuth } from "../auth/AuthContext";
import { ToastHost } from "./Toast";

export interface NavItem { to: string; label: string; end?: boolean }

export const ADMIN_NAV: NavItem[] = [
  { to: "/admin/videos", label: "Service videos" },
  { to: "/admin/photos", label: "Photos" },
  { to: "/admin/announcements", label: "Announcements" },
  { to: "/admin/attendance", label: "Today's attendance" },
  { to: "/admin/members", label: "Members" },
];

export const MANAGER_NAV: NavItem[] = [
  { to: "/manager", label: "Overview", end: true },
  { to: "/manager/activity", label: "Activity" },
  { to: "/manager/report", label: "Attendance report" },
  { to: "/manager/members", label: "Members & roles" },
  { to: "/manager/settings", label: "Church settings" },
  { to: "/manager/deleted", label: "Deleted items" },
  { to: "/admin/videos", label: "Admin tools" },
];

/** Computer layout for admins and the manager: sidebar with one link per page. */
export function DashboardLayout({ nav, title, kicker, headerRight, children }: {
  nav: NavItem[]; title: string; kicker?: string; headerRight?: ReactNode; children: ReactNode;
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  return (
    <div className="dash-shell">
      <aside className="dash-side">
        <div className="dash-brand">
          <img className="logo-circle small" src="/logo.jpg" alt="" width={44} height={44} />
          <span>House of Power Ministry International</span>
        </div>
        <nav aria-label="Dashboard">
          {nav.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => (isActive ? "side-link active" : "side-link")}>
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="dash-foot">
          <NavLink to="/home" className="side-link">My Present page</NavLink>
          <span>Signed in as <strong>{user?.full_name}</strong> · {user?.role}</span>
          <button type="button" className="link-btn" onClick={() => { logout(); navigate("/signin"); }}>Sign out</button>
        </div>
      </aside>
      <main className="dash-main">
        <div className="dash-head">
          <div>
            {kicker && <span className="kicker">{kicker}</span>}
            <h1>{title}</h1>
          </div>
          {headerRight}
        </div>
        {children}
      </main>
      <ToastHost />
    </div>
  );
}
