import { render } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter, Route, Routes } from "react-router";
import { AuthContext, type AuthValue } from "../auth/AuthContext";
import type { User } from "../api/types";

export const member: User = {
  id: 1, full_name: "Ama Mensah", phone: "+233241234567", gender: "female", role: "member", photo_url: null,
  created_at: "2026-12-01T10:00:00",
};

export function fakeAuth(user: User | null, extra: Partial<AuthValue> = {}): AuthValue {
  return {
    user, loading: false,
    login: vi.fn(), signup: vi.fn(), logout: vi.fn(), refresh: vi.fn(), setUser: vi.fn(),
    ...extra,
  };
}

/** Render `ui` at `path`, with a catch-all that prints where we ended up. */
export function renderAt(ui: ReactNode, { path = "/", user = member as User | null, routes = null as ReactNode, auth }: {
  path?: string; user?: User | null; routes?: ReactNode; auth?: AuthValue;
} = {}) {
  return render(
    <AuthContext.Provider value={auth ?? fakeAuth(user)}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={path} element={ui} />
          {routes}
          <Route path="*" element={<WhereAmI />} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

import { useLocation } from "react-router";
function WhereAmI() {
  return <div data-testid="location">{useLocation().pathname}</div>;
}

/** Mock fetch with a function of (url, init) returning [status, json]. */
export function mockFetch(handler: (url: string, init: RequestInit) => [number, unknown]) {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init = {}) => {
    const [status, body] = handler(String(input), init);
    return new Response(status === 204 ? null : JSON.stringify(body), {
      status, headers: { "Content-Type": "application/json" },
    });
  });
}
