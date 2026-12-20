import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { fakeAuth, member, mockFetch, renderAt } from "../../test/utils";
import { Home } from "./Home";
import { MySundays } from "./MySundays";
import { Profile } from "./Profile";
import { Videos } from "./Videos";
import * as geo from "../../lib/geolocation";
import * as speech from "../../lib/speak";

const POS = { lat: 5.6, lng: -0.18, accuracy_m: 10 };

function checkinReturns(status: number, body: unknown) {
  return mockFetch((url) => {
    if (url.endsWith("/checkins")) return [status, body];
    if (url.endsWith("/settings")) return [200, { church_lat: 5.6, church_lng: -0.18, radius_m: 150, start_time: "08:00", end_time: "13:00" }];
    if (url.includes("unread-count")) return [200, { count: 0 }];
    return [200, []];
  });
}

async function pressPresent() {
  await userEvent.click(screen.getByRole("button", { name: /PRESENT/ }));
}

test.each([
  [201, { status: "present" }, "YOU ARE PRESENT", "Thank you! God bless you."],
  [200, { status: "already" }, "YOU ARE PRESENT", "Thank you! God bless you."],
  [422, { detail: { code: "too_far", message: "m", distance_m: 3200 } }, "GO TO CHURCH FIRST", "You are not at church. Come to church, then press Present again."],
  [422, { detail: { code: "not_sunday", message: "m" } }, "NOT OPEN NOW", "You can press Present on Sunday between 08:00 and 13:00."],
  [422, { detail: { code: "outside_hours", message: "m" } }, "NOT OPEN NOW", "You can press Present on Sunday between 08:00 and 13:00."],
  [422, { detail: { code: "poor_accuracy", message: "m" } }, "MOVE OUTSIDE", "Your location is not clear. Step outside or near a door, then try again."],
  [422, { detail: { code: "not_configured", message: "m" } }, "NOT READY", "The church location has not been set yet. Please tell an elder."],
])("check-in result %i %j shows %s", async (status, body, heading, text) => {
  vi.spyOn(geo, "getPosition").mockResolvedValue(POS);
  checkinReturns(status, body);
  renderAt(<Home />, { path: "/home" });
  await pressPresent();
  expect(await screen.findByText(heading)).toBeInTheDocument();
  expect(screen.getByText(text)).toBeInTheDocument();
});

test("location turned off shows TURN ON LOCATION", async () => {
  vi.spyOn(geo, "getPosition").mockRejectedValue(new geo.GeoError("denied"));
  checkinReturns(201, {});
  renderAt(<Home />, { path: "/home" });
  await pressPresent();
  expect(await screen.findByText("TURN ON LOCATION")).toBeInTheDocument();
  expect(screen.getByText("Allow location for this site, then try again.")).toBeInTheDocument();
});

test("sends the phone position to the server", async () => {
  vi.spyOn(geo, "getPosition").mockResolvedValue(POS);
  const spy = checkinReturns(201, { status: "present" });
  renderAt(<Home />, { path: "/home" });
  await pressPresent();
  await screen.findByText("YOU ARE PRESENT");
  const call = spy.mock.calls.find(([u]) => String(u).endsWith("/checkins"))!;
  expect(JSON.parse(String(call[1]!.body))).toEqual(POS);
});

test("Try again returns to the PRESENT button", async () => {
  vi.spyOn(geo, "getPosition").mockResolvedValue(POS);
  checkinReturns(422, { detail: { code: "too_far", message: "m" } });
  renderAt(<Home />, { path: "/home" });
  await pressPresent();
  await userEvent.click(await screen.findByRole("button", { name: /Try again/ }));
  expect(screen.getByRole("button", { name: /PRESENT/ })).toBeInTheDocument();
});

test("Listen speaks the message on screen", async () => {
  const say = vi.spyOn(speech, "speak").mockImplementation(() => {});
  checkinReturns(201, {});
  renderAt(<Home />, { path: "/home" });
  await userEvent.click(screen.getByRole("button", { name: /Listen/ }));
  expect(say).toHaveBeenCalledWith("Press the big yellow button when you are in church.");
});

test("messages badge shows unread count and clears after opening", async () => {
  let read = false;
  const spy = mockFetch((url, init) => {
    if (url.includes("unread-count")) return [200, { count: read ? 0 : 2 }];
    if (url.endsWith("/announcements/read")) { read = true; return [204, null]; }
    if (url.endsWith("/announcements")) return [200, [
      { id: 2, title: "Carol service", body: "Thursday 6 PM", author: "Elder Boateng", created_at: "2026-12-18T10:00:00", read: false },
      { id: 1, title: "Youth meeting", body: "4 PM", author: "Elder Boateng", created_at: "2026-12-16T10:00:00", read: false },
    ]];
    return [200, {}];
  });
  renderAt(<Home />, { path: "/home" });
  const btn = await screen.findByRole("button", { name: "Messages, 2 new" });
  await userEvent.click(btn);
  expect(await screen.findByRole("dialog", { name: "Messages" })).toHaveTextContent("Carol service");
  expect(spy.mock.calls.some(([u, i]) => String(u).endsWith("/announcements/read") && i?.method === "POST")).toBe(true);
  await userEvent.click(screen.getByRole("button", { name: "Close" }));
  expect(screen.getByRole("button", { name: "Messages" })).toBeInTheDocument();
});

test("My Sundays shows 8 circles and the count", async () => {
  const weeks = Array.from({ length: 8 }, (_, i) => ({ date: `2026-12-${String(20 - i * 7 > 0 ? 20 - i * 7 : 1).padStart(2, "0")}`, present: i !== 2 }));
  mockFetch((url) => (url.endsWith("/checkins/me") ? [200, { attended: 7, total: 8, weeks }] : [200, { count: 0 }]));
  renderAt(<MySundays />, { path: "/sundays" });
  expect(await screen.findByText("7 / 8")).toBeInTheDocument();
  expect(screen.getAllByRole("img", { name: /Present|Absent/ })).toHaveLength(8);
  expect(screen.getAllByRole("img", { name: /Absent/ })).toHaveLength(1);
});

test("videos list plays inside, falls back to YouTube when embedding is blocked", async () => {
  const open = vi.spyOn(window, "open").mockImplementation(() => null);
  class FakePlayer {
    constructor(_el: unknown, opts: { events: { onError(e: { data: number }): void } }) {
      setTimeout(() => opts.events.onError({ data: 150 }), 0);
    }
    destroy() {}
  }
  (window as unknown as { YT: unknown }).YT = { Player: FakePlayer };
  mockFetch((url) => (url.endsWith("/videos") ? [200, [
    { id: 1, title: "Walking in Faith", service_date: "2026-12-13", preacher: "Pastor", youtube_id: "dQw4w9WgXcQ", thumbnail_url: "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg", created_at: "" },
  ]] : [200, { count: 0 }]));
  renderAt(<Videos />, { path: "/videos" });
  await userEvent.click(await screen.findByRole("button", { name: "Play Walking in Faith" }));
  await waitFor(() => expect(open).toHaveBeenCalledWith("https://www.youtube.com/watch?v=dQw4w9WgXcQ", "_blank", "noopener"));
  expect(screen.getByText("Opening on YouTube…")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Watch on YouTube" })).toHaveAttribute("href", "https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  delete (window as unknown as { YT?: unknown }).YT;
});

test("player falls back if it never becomes ready", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const open = vi.spyOn(window, "open").mockImplementation(() => null);
  (window as unknown as { YT: unknown }).YT = { Player: class { destroy() {} } };
  mockFetch((url) => (url.endsWith("/videos") ? [200, [
    { id: 1, title: "Sermon", service_date: "2026-12-13", preacher: "", youtube_id: "abcdefghijk", thumbnail_url: "", created_at: "" },
  ]] : [200, { count: 0 }]));
  renderAt(<Videos />, { path: "/videos" });
  await userEvent.click(await screen.findByRole("button", { name: "Play Sermon" }));
  await act(async () => { vi.advanceTimersByTime(8100); });
  expect(open).toHaveBeenCalledWith("https://www.youtube.com/watch?v=abcdefghijk", "_blank", "noopener");
  vi.useRealTimers();
  delete (window as unknown as { YT?: unknown }).YT;
});

test("profile photo upload updates the user", async () => {
  const updated = { ...member, photo_url: "/uploads/new.jpg" };
  mockFetch((url) => (url.endsWith("/users/me/photo") ? [200, updated] : [200, { count: 0 }]));
  const auth = fakeAuth(member);
  renderAt(<Profile />, { path: "/profile", auth });
  await userEvent.upload(screen.getByLabelText(/Choose a photo/), new File(["x"], "me.png", { type: "image/png" }));
  await waitFor(() => expect(auth.setUser).toHaveBeenCalledWith(updated));
  expect(screen.getByText("Photo saved.")).toBeInTheDocument();
});
