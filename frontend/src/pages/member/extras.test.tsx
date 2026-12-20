import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route } from "react-router";
import { member, mockFetch, renderAt } from "../../test/utils";
import { AdminPhotos } from "../admin/AdminPhotos";
import { Home } from "./Home";
import { Photos } from "./Photos";
import { Profile } from "./Profile";

const PHOTOS = [
  { id: 2, caption: "Choir", url: "/uploads/photos/b.jpg", posted_by: "Elder Boateng", created_at: "2026-12-20T10:00:00" },
  { id: 1, caption: "Baptism", url: "/uploads/photos/a.jpg", posted_by: "Elder Boateng", created_at: "2026-12-13T10:00:00" },
];
const elder = { ...member, id: 5, role: "admin" as const, full_name: "Elder Boateng" };

test("profile has a Back button that returns to Home", async () => {
  mockFetch(() => [200, { count: 0 }]);
  renderAt(<Profile />, { path: "/profile", routes: <Route path="/home" element={<p>HOME PAGE</p>} /> });
  await userEvent.click(screen.getByRole("link", { name: "Back" }));
  expect(await screen.findByText("HOME PAGE")).toBeInTheDocument();
});

test("members have a Photos tab", () => {
  mockFetch(() => [200, { count: 0 }]);
  renderAt(<Home />, { path: "/home" });
  expect(within(screen.getByRole("navigation", { name: "Main" })).getByRole("link", { name: /Photos/ })).toHaveAttribute("href", "/photos");
});

test("photos page shows pictures and opens one big", async () => {
  mockFetch((url) => [200, url.includes("/photos") ? PHOTOS : { count: 0 }]);
  renderAt(<Photos />, { path: "/photos" });
  await userEvent.click(await screen.findByRole("button", { name: "Open picture: Choir" }));
  const big = screen.getByRole("dialog", { name: "Choir" });
  expect(within(big).getByRole("img", { name: "Choir" })).toHaveAttribute("src", expect.stringContaining("/uploads/photos/b.jpg"));
  await userEvent.click(within(big).getByRole("button", { name: "Close" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("elder uploads a picture with a caption and can delete it", async () => {
  let list = [PHOTOS[1]];
  const sent: FormData[] = [];
  mockFetch((url, init) => {
    if (url.endsWith("/photos") && init.method === "POST") {
      sent.push(init.body as FormData);
      list = [PHOTOS[0], ...list];
      return [201, PHOTOS[0]];
    }
    if (url.endsWith("/photos/2") && init.method === "DELETE") { list = list.filter((p) => p.id !== 2); return [204, null]; }
    return [200, list];
  });
  renderAt(<AdminPhotos />, { path: "/admin/photos", user: elder });
  await screen.findByText("Baptism");
  await userEvent.type(screen.getByLabelText("Caption (optional)"), "Choir");
  await userEvent.upload(screen.getByLabelText("Choose pictures"), new File(["x"], "c.jpg", { type: "image/jpeg" }));
  await userEvent.click(screen.getByRole("button", { name: "Upload" }));
  expect(await screen.findByRole("status")).toHaveTextContent("1 picture uploaded");
  expect(sent[0].get("caption")).toBe("Choir");
  expect(await screen.findByText("Choir")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Delete Choir" }));
  await userEvent.click(screen.getByRole("button", { name: "Yes, delete" }));
  await vi.waitFor(() => expect(screen.queryByText("Choir")).not.toBeInTheDocument());
});

test("elders can delete a message straight from the Messages pop-up; members cannot", async () => {
  let items = [{ id: 7, title: "Wrong date", body: "Oops", author: "Elder Boateng", created_at: "2026-12-18T10:00:00", read: true }];
  mockFetch((url, init) => {
    if (url.endsWith("/announcements/7") && init.method === "DELETE") { items = []; return [204, null]; }
    if (url.includes("unread-count")) return [200, { count: 0 }];
    if (url.endsWith("/announcements/read")) return [204, null];
    return [200, items];
  });
  const { unmount } = renderAt(<Home />, { path: "/home", user: elder });
  await userEvent.click(screen.getByRole("button", { name: "Messages" }));
  const dlg = await screen.findByRole("dialog", { name: "Messages" });
  await userEvent.click(await within(dlg).findByRole("button", { name: "Delete Wrong date" }));
  await userEvent.click(screen.getByRole("button", { name: "Yes, delete" }));
  expect(await within(dlg).findByText("No messages yet.")).toBeInTheDocument();
  unmount();

  items = [{ ...items[0] ?? {}, id: 7, title: "Wrong date", body: "Oops", author: "x", created_at: "2026-12-18T10:00:00", read: true }];
  renderAt(<Home />, { path: "/home" });
  await userEvent.click(screen.getByRole("button", { name: "Messages" }));
  const d2 = await screen.findByRole("dialog", { name: "Messages" });
  await within(d2).findByText("Wrong date");
  expect(within(d2).queryByRole("button", { name: /Delete/ })).not.toBeInTheDocument();
});
