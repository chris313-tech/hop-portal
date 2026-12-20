import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { member, mockFetch, renderAt } from "../../test/utils";
import { AdminAnnouncements } from "./AdminAnnouncements";
import { AdminAttendance } from "./AdminAttendance";
import { AdminVideos } from "./AdminVideos";

const admin = { ...member, role: "admin" as const, full_name: "Elder Boateng" };
const VIDEO = { id: 1, title: "Walking in Faith", service_date: "2026-12-13", preacher: "Pastor", youtube_id: "dQw4w9WgXcQ", thumbnail_url: "", created_at: "" };

async function fillVideo(url: string) {
  await userEvent.type(screen.getByLabelText("Title"), "New sermon");
  await userEvent.type(screen.getByLabelText("YouTube link"), url);
}

test("bad YouTube link shows the server's message", async () => {
  mockFetch((url, init) => {
    if (url.endsWith("/videos") && init.method === "POST") return [422, { detail: "Please paste a YouTube link. Example: https://youtu.be/abc123XYZ_0" }];
    return [200, []];
  });
  renderAt(<AdminVideos />, { path: "/admin/videos", user: admin });
  await fillVideo("https://vimeo.com/1");
  await userEvent.click(screen.getByRole("button", { name: "Publish video to members" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Please paste a YouTube link");
});

test("valid video is added to the list and can be deleted after confirming", async () => {
  let list = [VIDEO];
  mockFetch((url, init) => {
    if (url.endsWith("/videos") && init.method === "POST") {
      const v = { ...VIDEO, id: 2, title: "New sermon" };
      list = [v, ...list];
      return [201, v];
    }
    if (url.endsWith("/videos/2") && init.method === "DELETE") { list = list.filter((v) => v.id !== 2); return [204, null]; }
    return [200, list];
  });
  renderAt(<AdminVideos />, { path: "/admin/videos", user: admin });
  expect(await screen.findByText("Walking in Faith")).toBeInTheDocument();
  await fillVideo("https://youtu.be/dQw4w9WgXcQ");
  await userEvent.click(screen.getByRole("button", { name: "Publish video to members" }));
  expect(await screen.findByRole("cell", { name: "New sermon" })).toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("Video published");
  await userEvent.click(screen.getByRole("button", { name: "Delete New sermon" }));
  await userEvent.click(screen.getByRole("button", { name: "Yes, delete" }));
  expect(await screen.findByText("Walking in Faith")).toBeInTheDocument();
  expect(screen.queryByRole("cell", { name: "New sermon" })).not.toBeInTheDocument();
});

test("announcement posts and deletes", async () => {
  let list: unknown[] = [];
  mockFetch((url, init) => {
    if (url.endsWith("/announcements") && init.method === "POST") {
      const a = { id: 5, title: "Carol service", body: "Thu 6 PM", author: "Elder Boateng", created_at: "2026-12-18T10:00:00", read: false };
      list = [a];
      return [201, a];
    }
    if (url.endsWith("/announcements/5") && init.method === "DELETE") { list = []; return [204, null]; }
    return [200, list];
  });
  renderAt(<AdminAnnouncements />, { path: "/admin/announcements", user: admin });
  await userEvent.type(screen.getByLabelText("Heading"), "Carol service");
  await userEvent.type(screen.getByLabelText("Message"), "Thu 6 PM");
  await userEvent.click(screen.getByRole("button", { name: "Post announcement" }));
  expect(await screen.findByText("Thu 6 PM")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Delete Carol service" }));
  await userEvent.click(screen.getByRole("button", { name: "Yes, delete" }));
  expect(await screen.findByText("No announcements yet.")).toBeInTheDocument();
});

test("attendance shows males, females, total and refreshes every 30 seconds", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const today = {
    date: "2026-12-20", male_count: 1, female_count: 2, total: 3,
    males: [{ user_id: 1, full_name: "Kofi", photo_url: null, checked_in_at: "2026-12-20T09:12:00", distance_m: 85 }],
    females: [
      { user_id: 2, full_name: "Esi", photo_url: null, checked_in_at: "2026-12-20T09:09:00", distance_m: 22 },
      { user_id: 3, full_name: "Ama", photo_url: null, checked_in_at: "2026-12-20T09:05:00", distance_m: 40 },
    ],
  };
  const spy = mockFetch(() => [200, today]);
  renderAt(<AdminAttendance />, { path: "/admin/attendance", user: admin });
  const total = await screen.findByText("Total present");
  expect(total.parentElement).toHaveTextContent("3");
  expect(screen.getByText("Males present").parentElement).toHaveTextContent("1");
  expect(screen.getByText("Females present").parentElement).toHaveTextContent("2");
  const females = screen.getByRole("table", { name: "Females" });
  expect(within(females).getAllByRole("row")).toHaveLength(3);
  expect(within(screen.getByRole("table", { name: "Males" })).getByText("85 m")).toBeInTheDocument();
  const before = spy.mock.calls.length;
  await act(async () => { vi.advanceTimersByTime(30000); });
  expect(spy.mock.calls.length).toBeGreaterThan(before);
  vi.useRealTimers();
});
