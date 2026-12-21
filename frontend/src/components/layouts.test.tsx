import { screen } from "@testing-library/react";
import { MemberLayout } from "./MemberLayout";
import { DashboardLayout, ADMIN_NAV, MANAGER_NAV } from "./DashboardLayout";
import { member, mockFetch, renderAt } from "../test/utils";

test("member tabs are links to separate pages, current one marked", async () => {
  mockFetch(() => [200, { count: 0 }]);
  renderAt(<MemberLayout><p>body</p></MemberLayout>, { path: "/videos", user: member });
  const tabs = screen.getByRole("navigation", { name: "Main" });
  expect(tabs.querySelectorAll("a")).toHaveLength(4);
  expect(screen.getByRole("link", { name: /Home/ })).toHaveAttribute("href", "/home");
  expect(screen.getByRole("link", { name: /Videos/ })).toHaveAttribute("aria-current", "page");
  expect(screen.getByRole("link", { name: /My Sundays/ })).toHaveAttribute("href", "/sundays");
});

test("admins and the manager get a Manage tab to their tools; members do not", async () => {
  mockFetch(() => [200, { count: 0 }]);
  const { unmount } = renderAt(<MemberLayout><p>body</p></MemberLayout>, { path: "/home", user: { ...member, role: "admin" } });
  expect(screen.getByRole("link", { name: /Manage/ })).toHaveAttribute("href", "/admin/videos");
  expect(screen.getByRole("button", { name: "Messages" })).toBeInTheDocument();
  unmount();
  renderAt(<MemberLayout><p>body</p></MemberLayout>, { path: "/home", user: { ...member, role: "manager" } });
  expect(screen.getByRole("link", { name: /Manage/ })).toHaveAttribute("href", "/manager");
});

test("members see no Manage tab", () => {
  mockFetch(() => [200, { count: 0 }]);
  renderAt(<MemberLayout><p>body</p></MemberLayout>, { path: "/home", user: member });
  expect(screen.queryByRole("link", { name: /Manage/ })).not.toBeInTheDocument();
});

test("admin sidebar has one link per page", () => {
  renderAt(<DashboardLayout nav={ADMIN_NAV} title="Service videos"><p>x</p></DashboardLayout>,
    { path: "/admin/videos", user: { ...member, role: "admin" } });
  expect(screen.getByRole("link", { name: "Service videos" })).toHaveAttribute("aria-current", "page");
  expect(screen.getByRole("link", { name: "Announcements" })).toHaveAttribute("href", "/admin/announcements");
  expect(screen.getByRole("link", { name: "Today's attendance" })).toHaveAttribute("href", "/admin/attendance");
  expect(screen.getByRole("heading", { level: 1, name: "Service videos" })).toBeInTheDocument();
});

test("manager sidebar lists all manager pages", () => {
  renderAt(<DashboardLayout nav={MANAGER_NAV} title="Overview"><p>x</p></DashboardLayout>,
    { path: "/manager", user: { ...member, role: "manager" } });
  for (const name of ["Overview", "Activity", "Attendance report", "Members & roles", "Church settings", "Deleted items", "Admin tools"]) {
    expect(screen.getByRole("link", { name })).toBeInTheDocument();
  }
});
