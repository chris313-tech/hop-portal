import type { ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router";
import { toolsFor, useAuth } from "../auth/AuthContext";
import { Avatar } from "./Avatar";
import { CalendarIcon, GridIcon, HomeIcon, PictureIcon, PlayIcon } from "./Icons";
import { MessagesButton } from "./MessagesPopup";
import { ToastHost } from "./Toast";

const TABS = [
  { to: "/home", label: "Home", Icon: HomeIcon },
  { to: "/videos", label: "Videos", Icon: PlayIcon },
  { to: "/photos", label: "Photos", Icon: PictureIcon },
  { to: "/sundays", label: "My Sundays", Icon: CalendarIcon },
];

/** Phone layout for everyone: top bar (logo, messages, photo) and big picture tabs.
 *  Admins and the manager get one more tab, Manage, that opens their own tools. */
export function MemberLayout({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const first = user?.full_name.split(" ")[0] ?? "";
  const tools = user ? toolsFor(user.role) : null;
  const tabs = tools ? [...TABS, { to: tools, label: "Manage", Icon: GridIcon }] : TABS;
  return (
    <div className="member-shell">
      <header className="member-top">
        <img className="logo-circle" src="/logo.jpg" alt="House of Power Ministry International logo" width={48} height={48} />
        <div className="member-hello">
          <span>Hello</span>
          <strong>{first}</strong>
        </div>
        <MessagesButton />
        <Link to="/profile" aria-label="My profile" className="avatar-link">
          <Avatar name={user?.full_name ?? ""} photoUrl={user?.photo_url ?? null} size={48} />
        </Link>
      </header>
      <main key={pathname} className="member-main page-enter">{children}</main>
      <ToastHost />
      <nav className="member-tabs glass" aria-label="Main" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
        {tabs.map(({ to, label, Icon }) => (
          <NavLink key={to} to={to} className={({ isActive }) => (isActive ? "tab active" : "tab")}>
            <span className="tab-pill"><Icon size={26} /></span>
            {label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
