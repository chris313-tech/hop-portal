import { screen } from "@testing-library/react";
import { RequireRole } from "./RequireRole";
import { member, renderAt } from "../test/utils";

const page = <RequireRole roles={["manager"]}><p>secret</p></RequireRole>;

test("signed-out visitor goes to /signin", () => {
  renderAt(page, { path: "/manager", user: null });
  expect(screen.getByTestId("location")).toHaveTextContent("/signin");
});

test("member visiting manager page goes to /home", () => {
  renderAt(page, { path: "/manager", user: member });
  expect(screen.getByTestId("location")).toHaveTextContent("/home");
});

test("admin visiting manager page goes to /admin/videos", () => {
  renderAt(page, { path: "/manager", user: { ...member, role: "admin" } });
  expect(screen.getByTestId("location")).toHaveTextContent("/admin/videos");
});

test("manager sees the page", () => {
  renderAt(page, { path: "/manager", user: { ...member, role: "manager" } });
  expect(screen.getByText("secret")).toBeInTheDocument();
});
