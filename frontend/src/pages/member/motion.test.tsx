import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { fakeAuth, member, mockFetch, renderAt } from "../../test/utils";
import { SignIn } from "../public/SignIn";
import { Welcome } from "../public/Welcome";
import { Home } from "./Home";
import { Profile } from "./Profile";

const WEEKS = { attended: 6, total: 8, weeks: Array.from({ length: 8 }, (_, i) => ({ date: `2026-12-${String(20 - i * 7 > 0 ? 20 - i * 7 : 1).padStart(2, "0")}`, present: i !== 2 && i !== 5 })) };
const VIDEOS = [{ id: 1, title: "Walking in Faith", service_date: "2026-12-20", preacher: "Pastor", youtube_id: "dQw4w9WgXcQ", thumbnail_url: "/t.jpg", created_at: "" }];
const PHOTOS = [{ id: 3, caption: "Harvest Sunday", url: "/uploads/photos/a.jpg", posted_by: "Elder", created_at: "2026-12-20T10:00:00" }];

function churchApi(url: string): [number, unknown] {
  if (url.includes("/checkins/me")) return [200, WEEKS];
  if (url.includes("/videos")) return [200, VIDEOS];
  if (url.includes("/photos")) return [200, PHOTOS];
  if (url.includes("unread-count")) return [200, { count: 0 }];
  if (url.includes("/settings")) return [200, { church_lat: 5, church_lng: 0, radius_m: 150, start_time: "08:00", end_time: "13:00" }];
  return [200, []];
}

test("welcome opens with the animated church splash, then shows the buttons", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  sessionStorage.clear();
  renderAt(<Welcome />, { user: null });
  const splash = screen.getByTestId("splash");
  expect(splash).toHaveTextContent("Heaven Oo!!!");
  await act(async () => { vi.advanceTimersByTime(3000); });
  expect(screen.queryByTestId("splash")).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: /Create an account/ })).toBeInTheDocument();
  vi.useRealTimers();
});

test("splash shows only once per visit", () => {
  sessionStorage.setItem("hop_splash_seen", "1");
  renderAt(<Welcome />, { user: null });
  expect(screen.queryByTestId("splash")).not.toBeInTheDocument();
});

test("sign in shows the 'Signing you in' screen before the dashboard", async () => {
  const auth = fakeAuth(null, { login: vi.fn().mockResolvedValue(member) });
  renderAt(<SignIn />, { path: "/signin", auth });
  await userEvent.type(screen.getByLabelText("Phone number"), "0241234567");
  await userEvent.type(screen.getByLabelText("4-digit PIN"), "1234");
  await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
  expect(await screen.findByText("Signing you in…")).toBeInTheDocument();
  expect(await screen.findByTestId("location")).toHaveTextContent("/home");
});

test("home greets the member and shows latest church posts and attendance progress", async () => {
  vi.setSystemTime(new Date(2026, 11, 20, 9, 30));
  mockFetch(churchApi);
  renderAt(<Home />, { path: "/home" });
  expect(screen.getByText("Good morning, Ama")).toBeInTheDocument();
  const latest = await screen.findByRole("region", { name: "Latest from church" });
  expect(within(latest).getByRole("link", { name: /Walking in Faith/ })).toHaveAttribute("href", "/videos");
  expect(within(latest).getByRole("link", { name: /Harvest Sunday/ })).toHaveAttribute("href", "/photos");
  const bar = screen.getByRole("progressbar", { name: "Sundays you came" });
  expect(bar).toHaveAttribute("aria-valuenow", "6");
  expect(bar).toHaveAttribute("aria-valuemax", "8");
  vi.useRealTimers();
});

test("pressing Present also pops up a small confirmation", async () => {
  mockFetch((url, init) => (url.endsWith("/checkins") && init.method === "POST" ? [201, { status: "present" }] : churchApi(url)));
  vi.spyOn(await import("../../lib/geolocation"), "getPosition").mockResolvedValue({ lat: 5, lng: 0, accuracy_m: 5 });
  renderAt(<Home />, { path: "/home" });
  await userEvent.click(screen.getByRole("button", { name: /PRESENT/ }));
  expect(await screen.findByTestId("toast")).toHaveTextContent("You are marked present");
});

test("profile shows Sunday stats and a settings list", async () => {
  mockFetch(churchApi);
  renderAt(<Profile />, { path: "/profile" });
  const stats = await screen.findByRole("list", { name: "My Sundays summary" });
  expect(within(stats).getByText("Came").parentElement).toHaveTextContent("6");
  expect(within(stats).getByText("Missed").parentElement).toHaveTextContent("2");
  const settings = screen.getByText("My account").parentElement!;
  expect(within(settings).getByRole("link", { name: /My Sundays/ })).toHaveAttribute("href", "/sundays");
  expect(screen.getByRole("button", { name: /Change my PIN/ })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Sign out/ })).toBeInTheDocument();
});

test("change PIN opens a sheet from the bottom and confirms with a pop-up", async () => {
  const calls: string[] = [];
  mockFetch((url, init) => {
    if (url.endsWith("/users/me/pin")) { calls.push(String(init.body)); return [204, null]; }
    return churchApi(url);
  });
  renderAt(<Profile />, { path: "/profile" });
  await userEvent.click(await screen.findByRole("button", { name: /Change my PIN/ }));
  const sheet = screen.getByRole("dialog", { name: "Change my PIN" });
  expect(sheet).toHaveClass("sheet");
  await userEvent.type(within(sheet).getByLabelText("Current PIN"), "1234");
  await userEvent.type(within(sheet).getByLabelText("New PIN"), "4321");
  await userEvent.click(within(sheet).getByRole("button", { name: "Save new PIN" }));
  expect(await screen.findByTestId("toast")).toHaveTextContent("PIN changed");
  expect(calls[0]).toContain('"new_pin":"4321"');
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("messages open as a sheet from the bottom", async () => {
  mockFetch(churchApi);
  renderAt(<Home />, { path: "/home" });
  await userEvent.click(screen.getByRole("button", { name: "Messages" }));
  expect(await screen.findByRole("dialog", { name: "Messages" })).toHaveClass("sheet");
});
