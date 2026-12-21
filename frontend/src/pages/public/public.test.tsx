import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route } from "react-router";
import { ApiError } from "../../api/client";
import { fakeAuth, member, mockFetch, renderAt } from "../../test/utils";
import { SignIn } from "./SignIn";
import { SignUp } from "./SignUp";
import { Welcome } from "./Welcome";

test("welcome links to sign up and sign in, shows church name and motto", () => {
  sessionStorage.setItem("hop_splash_seen", "1");
  renderAt(<Welcome />, { path: "/", user: null });
  expect(screen.getByRole("heading", { name: /House of Power Ministry International/ })).toBeInTheDocument();
  expect(screen.getByText("Heaven Oo!!! Ɛho ɛna Yɛpɛ")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Create an account" })).toHaveAttribute("href", "/signup");
  expect(screen.getByRole("link", { name: "I already have an account" })).toHaveAttribute("href", "/signin");
});

async function fill(phone = "0241234567", pin = "1234") {
  await userEvent.type(screen.getByLabelText("Phone number"), phone);
  await userEvent.type(screen.getByLabelText(/PIN/), pin);
}

test("sign in shows lockout message on 423", async () => {
  const auth = fakeAuth(null, { login: vi.fn().mockRejectedValue(new ApiError(423, "Too many wrong PINs. Try again in 15 minutes.")) });
  renderAt(<SignIn />, { path: "/signin", auth });
  await fill();
  await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Too many wrong PINs. Try again in 15 minutes.");
});

test("sign in shows wrong PIN message on 401", async () => {
  const auth = fakeAuth(null, { login: vi.fn().mockRejectedValue(new ApiError(401, "x")) });
  renderAt(<SignIn />, { path: "/signin", auth });
  await fill();
  await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Wrong phone number or PIN.");
});

test("sign in sends admins to the big Present page like everyone", async () => {
  const auth = fakeAuth(null, { login: vi.fn().mockResolvedValue({ ...member, role: "admin" }) });
  renderAt(<SignIn />, { path: "/signin", auth });
  await fill();
  await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
  expect(await screen.findByTestId("location")).toHaveTextContent("/home");
  expect(auth.login).toHaveBeenCalledWith("0241234567", "1234");
});

test("PIN field keeps digits only, max 4", async () => {
  renderAt(<SignIn />, { path: "/signin", user: null });
  const pin = screen.getByLabelText(/PIN/);
  await userEvent.type(pin, "12a345");
  expect(pin).toHaveValue("1234");
});

test("sign up requires a gender", async () => {
  const auth = fakeAuth(null);
  renderAt(<SignUp />, { path: "/signup", auth });
  await userEvent.type(screen.getByLabelText("Full name"), "Ama Mensah");
  await fill();
  await userEvent.click(screen.getByRole("button", { name: "Create my account" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Choose Male or Female");
  expect(auth.signup).not.toHaveBeenCalled();
});

test("sign up creates account, uploads optional photo, goes home", async () => {
  const auth = fakeAuth(null, { signup: vi.fn().mockResolvedValue(member) });
  const spy = mockFetch(() => [200, { ...member, photo_url: "/uploads/a.jpg" }]);
  renderAt(<SignUp />, { path: "/signup", auth, routes: <Route path="/home" element={<p>home page</p>} /> });
  await userEvent.type(screen.getByLabelText("Full name"), "Ama Mensah");
  await fill();
  await userEvent.click(screen.getByRole("radio", { name: /Female/ }));
  const file = new File(["img"], "me.png", { type: "image/png" });
  await userEvent.upload(screen.getByLabelText(/photo/i), file);
  await userEvent.click(screen.getByRole("button", { name: "Create my account" }));
  expect(await screen.findByText("home page")).toBeInTheDocument();
  expect(auth.signup).toHaveBeenCalledWith({ full_name: "Ama Mensah", phone: "0241234567", gender: "female", pin: "1234" });
  expect(String(spy.mock.calls[0][0])).toContain("/users/me/photo");
});
