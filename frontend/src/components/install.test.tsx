import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import manifestText from "../../public/manifest.webmanifest?raw";
import { fakeAuth, member, renderAt } from "../test/utils";
import { Welcome } from "../pages/public/Welcome";
import { InstallApp } from "./InstallApp";

const UA = navigator.userAgent;
afterEach(() => Object.defineProperty(navigator, "userAgent", { value: UA, configurable: true }));

test("Android/Chrome: shows 'Add to my phone' and opens the install prompt", async () => {
  renderAt(<InstallApp />);
  expect(screen.queryByRole("button", { name: /Add to my phone/ })).not.toBeInTheDocument();
  const prompt = vi.fn().mockResolvedValue(undefined);
  const ev = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), { prompt, userChoice: Promise.resolve({ outcome: "accepted" }) });
  act(() => { window.dispatchEvent(ev); });
  await userEvent.click(screen.getByRole("button", { name: /Add to my phone/ }));
  expect(prompt).toHaveBeenCalled();
});

test("iPhone: shows how to add it with the Share button", async () => {
  Object.defineProperty(navigator, "userAgent", { value: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1", configurable: true });
  renderAt(<InstallApp />);
  await userEvent.click(screen.getByRole("button", { name: /Add to my phone/ }));
  const sheet = screen.getByRole("dialog", { name: "Add to your home screen" });
  expect(within(sheet).getByText("Share", { selector: "strong" })).toBeInTheDocument();
  expect(within(sheet).getByText(/Add to Home Screen/)).toBeInTheDocument();
});

test("hidden when already opened from the home screen", () => {
  Object.defineProperty(navigator, "userAgent", { value: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)", configurable: true });
  Object.defineProperty(navigator, "standalone", { value: true, configurable: true });
  renderAt(<InstallApp />);
  expect(screen.queryByRole("button", { name: /Add to my phone/ })).not.toBeInTheDocument();
  Object.defineProperty(navigator, "standalone", { value: false, configurable: true });
});

test("opening the app while signed in goes straight to the member's page", async () => {
  sessionStorage.setItem("hop_splash_seen", "1");
  renderAt(<Welcome />, { auth: fakeAuth(member) });
  expect(await screen.findByTestId("location")).toHaveTextContent("/home");
});

test("app manifest makes it installable with the church name, colours and icons", () => {
  const m = JSON.parse(manifestText);
  const files = Object.keys(import.meta.glob("../../public/*.png"));
  expect(m.name).toBe("House of Power Ministry International");
  expect(m.short_name).toBe("HOP Church");
  expect(m.display).toBe("standalone");
  expect(m.start_url).toBe("/");
  expect(m.theme_color).toBe("#1B2A4A");
  const sizes = m.icons.map((i: { sizes: string }) => i.sizes);
  expect(sizes).toEqual(expect.arrayContaining(["192x192", "512x512"]));
  expect(m.icons.some((i: { purpose?: string }) => i.purpose === "maskable")).toBe(true);
  for (const i of m.icons) expect(files).toContain("../../public" + i.src);
});
