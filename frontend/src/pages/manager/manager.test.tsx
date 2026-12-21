import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { member, mockFetch, renderAt } from "../../test/utils";
import * as geo from "../../lib/geolocation";
import { Activity } from "./Activity";
import { Deleted } from "./Deleted";
import { Members } from "./Members";
import { Overview } from "./Overview";
import { Report } from "./Report";
import { Settings } from "./Settings";

const manager = { ...member, id: 9, role: "manager" as const, full_name: "Pastor Mensah" };
const weeks = Array.from({ length: 8 }, (_, i) => ({ date: `2026-12-${String(20 - i).padStart(2, "0")}`, male: i, female: i + 1, total: 2 * i + 1 }));

test("overview shows member tiles and an 8-bar chart", async () => {
  mockFetch(() => [200, { members: { total: 30, male: 12, female: 18 }, last_sunday: weeks[0], blocked_last_sunday: 2, weeks }]);
  renderAt(<Overview />, { path: "/manager", user: manager });
  expect((await screen.findByText("Members")).parentElement).toHaveTextContent("30");
  expect(screen.getByText("Male members").parentElement).toHaveTextContent("12");
  expect(screen.getByText("Female members").parentElement).toHaveTextContent("18");
  expect(screen.getByText("Blocked (too far)").parentElement).toHaveTextContent("2");
  const chart = screen.getByRole("img", { name: /Attendance for the last 8 Sundays/ });
  expect(chart.querySelectorAll(".chart-col")).toHaveLength(8);
});

test("activity filters by kind", async () => {
  const spy = mockFetch(() => [200, [{ kind: "attendance", text: "Ama pressed Present", created_at: "2026-12-20T09:00:00" }]]);
  renderAt(<Activity />, { path: "/manager/activity", user: manager });
  expect(await screen.findByText("Ama pressed Present")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Attendance" }));
  expect(String(spy.mock.calls.at(-1)![0])).toContain("/reports/activity?kind=attendance");
});

test("report shows weeks, a total row and downloads the CSV", async () => {
  const spy = mockFetch((url) => url.includes(".csv") ? [200, "csv"] : [200, { weeks, totals: { male: 28, female: 36, total: 64 }, averages: { male: 4, female: 5, total: 8 } }]);
  const create = vi.fn(() => "blob:x");
  Object.assign(URL, { createObjectURL: create, revokeObjectURL: vi.fn() });
  renderAt(<Report />, { path: "/manager/report", user: manager });
  const table = await screen.findByRole("table");
  const rows = within(table).getAllByRole("row");
  expect(rows).toHaveLength(1 + 8 + 2);
  expect(rows.at(-2)).toHaveTextContent("Total");
  expect(rows.at(-2)).toHaveTextContent("64");
  await userEvent.click(screen.getByRole("button", { name: "Download as spreadsheet" }));
  expect(spy.mock.calls.some(([u]) => String(u).includes("/reports/attendance.csv"))).toBe(true);
  expect(create).toHaveBeenCalled();
});

const ROWS = [
  { ...member, id: 1, attended_8wk: 6, photo_url: "/uploads/a.jpg" },
  { ...member, id: 2, full_name: "Kofi Owusu", gender: "male", role: "admin", attended_8wk: 3 },
];

test("members: search, role change, reset PIN, delete", async () => {
  const calls: string[] = [];
  mockFetch((url, init) => {
    calls.push(`${init.method ?? "GET"} ${url.replace(/^https?:\/\/[^/]+/, "")} ${init.body ?? ""}`);
    if (init.method === "PATCH") return [200, { ...ROWS[0], role: "admin" }];
    if (init.method && init.method !== "GET") return [204, null];
    return [200, ROWS];
  });
  renderAt(<Members />, { path: "/manager/members", user: manager });
  const row = (await screen.findByText("Ama Mensah")).closest("tr")!;
  expect(row).toHaveTextContent("Female");
  expect(within(row).getByRole("img")).toHaveAttribute("src", expect.stringContaining("/uploads/a.jpg"));

  await userEvent.type(screen.getByLabelText("Search by name or phone"), "kofi");
  await vi.waitFor(() => expect(calls.some((c) => c.startsWith("GET /users?q=kofi"))).toBe(true));

  await userEvent.selectOptions(within(row).getByLabelText("Role for Ama Mensah"), "admin");
  expect(calls.some((c) => c.startsWith("PATCH /users/1/role") && c.includes('"admin"'))).toBe(true);

  await userEvent.click(within(row).getByRole("button", { name: "Reset PIN for Ama Mensah" }));
  await userEvent.type(screen.getByLabelText("New 4-digit PIN"), "4321");
  await userEvent.click(screen.getByRole("button", { name: "Save new PIN" }));
  await vi.waitFor(() => expect(calls.some((c) => c.startsWith("POST /users/1/reset-pin") && c.includes("4321"))).toBe(true));
  // the confirmation pops up on screen (a phone may be scrolled far below the top of the page)
  expect(await screen.findByTestId("toast")).toHaveTextContent("New PIN saved for Ama Mensah");
  expect(within(row).getByText(/New PIN saved/)).toBeInTheDocument();

  await userEvent.click(within(row).getByRole("button", { name: "Delete Ama Mensah" }));
  await userEvent.click(screen.getByRole("button", { name: "Yes, delete" }));
  await vi.waitFor(() => expect(calls.some((c) => c.startsWith("DELETE /users/1"))).toBe(true));
});

test("settings: use my location fills the point; server errors show", async () => {
  vi.spyOn(geo, "getPosition").mockResolvedValue({ lat: 5.61, lng: -0.19, accuracy_m: 12 });
  mockFetch((_u, init) => init.method === "PUT"
    ? [422, { detail: [{ msg: "Value error, Closing time must be after opening time" }] }]
    : [200, { church_lat: 0, church_lng: 0, radius_m: 150, start_time: "08:00", end_time: "13:00" }]);
  renderAt(<Settings />, { path: "/manager/settings", user: manager });
  await screen.findByDisplayValue("150");
  await userEvent.click(screen.getByRole("button", { name: "Use my location" }));
  expect(await screen.findByDisplayValue("5.61")).toBeInTheDocument();
  expect(screen.getByDisplayValue("-0.19")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Save settings" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Closing time must be after opening time");
});

test("deleted items can be restored", async () => {
  let items = [{ kind: "video", id: 4, label: "Old sermon", deleted_at: "2026-12-10T10:00:00", restore_until: "2027-01-09T10:00:00" }];
  const spy = mockFetch((_u, init) => {
    if (init.method === "POST") { items = []; return [200, {}]; }
    return [200, items];
  });
  renderAt(<Deleted />, { path: "/manager/deleted", user: manager });
  await userEvent.click(await screen.findByRole("button", { name: "Restore Old sermon" }));
  expect(await screen.findByText("Nothing deleted in the last 30 days.")).toBeInTheDocument();
  expect(spy.mock.calls.some(([u]) => String(u).endsWith("/deleted/video/4/restore"))).toBe(true);
});

test("admins see members but cannot change roles or touch other admins", async () => {
  mockFetch(() => [200, ROWS]);
  renderAt(<Members />, { path: "/admin/members", user: { ...manager, role: "admin" } });
  const ama = (await screen.findByText("Ama Mensah")).closest("tr")!;
  const kofi = screen.getByText("Kofi Owusu").closest("tr")!;
  expect(within(ama).queryByRole("combobox")).not.toBeInTheDocument();
  expect(within(ama).getByRole("button", { name: "Delete Ama Mensah" })).toBeInTheDocument();
  expect(within(kofi).queryByRole("button", { name: /Delete|Reset/ })).not.toBeInTheDocument();
  expect(screen.getByRole("navigation", { name: "Dashboard" })).toHaveTextContent("Service videos");
});
