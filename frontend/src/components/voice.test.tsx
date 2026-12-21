import { fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { member, mockFetch, renderAt } from "../test/utils";
import { AdminAnnouncements } from "../pages/admin/AdminAnnouncements";
import { Home } from "../pages/member/Home";
import { Avatar } from "./Avatar";
import { MessagesButton } from "./MessagesPopup";

const admin = { ...member, role: "admin" as const, full_name: "Elder Boateng" };
const VOICE = {
  id: 9, title: "Sunday reminder", body: "", author: "Elder Boateng", created_at: "2026-12-20T09:00:00", read: false,
  audio_url: "/uploads/voice/abc.webm",
};

beforeEach(() => {
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
});

test("elder posts a voice message from a sound file", async () => {
  let list: unknown[] = [];
  let sent: FormData | null = null;
  mockFetch((url, init) => {
    if (url.endsWith("/announcements/voice") && init.method === "POST") {
      sent = init.body as FormData;
      list = [VOICE];
      return [201, VOICE];
    }
    return [200, list];
  });
  renderAt(<AdminAnnouncements />, { path: "/admin/announcements", user: admin });
  const box = screen.getByRole("region", { name: "Voice message" });
  await userEvent.type(within(box).getByLabelText(/What is it about/), "Sunday reminder");
  const file = new File(["sound"], "note.m4a", { type: "audio/mp4" });
  await userEvent.upload(within(box).getByLabelText("Or choose a sound file"), file);
  await userEvent.click(within(box).getByRole("button", { name: "Post voice message" }));
  expect(await screen.findByRole("button", { name: "Play Sunday reminder" })).toBeInTheDocument();
  expect(sent!.get("title")).toBe("Sunday reminder");
  expect((sent!.get("file") as File).name).toBe("note.m4a");
  expect(screen.getByRole("status")).toHaveTextContent("Voice message posted");
});

test("elder records with the microphone, listens back, then posts", async () => {
  const track = { stop: vi.fn() };
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true, value: { getUserMedia: vi.fn().mockResolvedValue({ getTracks: () => [track] }) },
  });
  class FakeRecorder {
    static isTypeSupported = (t: string) => t === "audio/webm";
    mimeType = "audio/webm";
    ondataavailable: ((e: { data: Blob }) => void) | null = null;
    onstop: (() => void) | null = null;
    start() {}
    stop() { this.ondataavailable?.({ data: new Blob(["sound"], { type: "audio/webm" }) }); this.onstop?.(); }
  }
  vi.stubGlobal("MediaRecorder", FakeRecorder);
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:preview", revokeObjectURL: () => {} }));
  let sent: FormData | null = null;
  mockFetch((url, init) => {
    if (url.endsWith("/announcements/voice")) { sent = init.body as FormData; return [201, VOICE]; }
    return [200, []];
  });
  renderAt(<AdminAnnouncements />, { path: "/admin/announcements", user: admin });
  const box = screen.getByRole("region", { name: "Voice message" });
  expect(within(box).getByRole("button", { name: "Post voice message" })).toBeDisabled();
  await userEvent.click(within(box).getByRole("button", { name: "Start recording" }));
  await userEvent.click(await within(box).findByRole("button", { name: "Stop recording" }));
  expect(track.stop).toHaveBeenCalled();
  expect(within(box).getByRole("button", { name: "Play your recording" })).toBeInTheDocument();
  await userEvent.click(within(box).getByRole("button", { name: "Post voice message" }));
  await screen.findByText("Voice message posted.");
  expect((sent!.get("file") as File).type).toBe("audio/webm");
  vi.unstubAllGlobals();
});

test("member hears a voice message in Messages with one big Play button", async () => {
  mockFetch((url) => {
    if (url.endsWith("/unread-count")) return [200, { count: 1 }];
    if (url.endsWith("/announcements/read")) return [204, null];
    return [200, [VOICE]];
  });
  renderAt(<MessagesButton />);
  await userEvent.click(await screen.findByRole("button", { name: "Messages, 1 new" }));
  const sheet = await screen.findByRole("dialog", { name: "Messages" });
  const play = await within(sheet).findByRole("button", { name: "Play Sunday reminder" });
  await userEvent.click(play);
  expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();
  expect(within(sheet).getByRole("button", { name: "Pause Sunday reminder" })).toBeInTheDocument();
});

test("member Home shows the newest voice message to listen to", async () => {
  mockFetch((url) => {
    if (url.endsWith("/announcements")) return [200, [{ ...VOICE, id: 1, title: "Old text", audio_url: null }, VOICE]];
    if (url.endsWith("/unread-count")) return [200, { count: 0 }];
    return [200, []];
  });
  renderAt(<Home />, { path: "/home" });
  const card = await screen.findByRole("region", { name: "Voice message from church" });
  expect(within(card).getByRole("button", { name: "Play Sunday reminder" })).toBeInTheDocument();
  expect(card).toHaveTextContent("Elder Boateng");
});

test("a picture that will not load shows the person's initials instead", () => {
  render(<Avatar name="Agartha Owusu" photoUrl="/uploads/gone.jpg" size={32} />);
  fireEvent.error(screen.getByRole("img", { name: "Agartha Owusu" }));
  expect(screen.getByRole("img", { name: "Agartha Owusu" })).toHaveTextContent("AO");
});

import { render } from "@testing-library/react";
