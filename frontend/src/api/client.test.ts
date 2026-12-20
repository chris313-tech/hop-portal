import { api, ApiError, setToken } from "./client";
import { mockFetch } from "../test/utils";

test("api sends the bearer token and parses JSON", async () => {
  setToken("abc");
  const spy = mockFetch(() => [200, { ok: true }]);
  const res = await api<{ ok: boolean }>("/auth/me");
  expect(res.ok).toBe(true);
  const [url, init] = spy.mock.calls[0];
  expect(String(url)).toBe("http://localhost:8000/auth/me");
  expect(new Headers(init!.headers).get("Authorization")).toBe("Bearer abc");
});

test("api throws ApiError with status and detail", async () => {
  mockFetch(() => [423, { detail: "Too many wrong PINs. Try again in 15 minutes." }]);
  await expect(api("/auth/login", { method: "POST", body: {} })).rejects.toMatchObject({
    status: 423, detail: "Too many wrong PINs. Try again in 15 minutes.",
  });
  await expect(api("/x")).rejects.toBeInstanceOf(ApiError);
});

test("api returns undefined for 204", async () => {
  mockFetch(() => [204, null]);
  expect(await api("/announcements/read", { method: "POST" })).toBeUndefined();
});

test("api sends JSON bodies", async () => {
  const spy = mockFetch(() => [201, {}]);
  await api("/videos", { method: "POST", body: { title: "T" } });
  const init = spy.mock.calls[0][1]!;
  expect(init.method).toBe("POST");
  expect(init.body).toBe('{"title":"T"}');
  expect(new Headers(init.headers).get("Content-Type")).toBe("application/json");
});
