import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { ApiError } from "../../api/client";
import { homeFor, useAuth } from "../../auth/AuthContext";
import { PhoneField, PinField, PublicHeader } from "./PublicHeader";

export function SignIn() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const user = await login(phone, pin);
      navigate(homeFor(user.role), { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.status === 423) setError(err.text);
      else if (err instanceof ApiError && err.status === 401) setError("Wrong phone number or PIN.");
      else setError(err instanceof ApiError ? err.text : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="public">
      <PublicHeader subtitle="Welcome back." />
      <form className="public-body" onSubmit={submit}>
        <h2>Sign in</h2>
        <PhoneField value={phone} onChange={setPhone} />
        <PinField id="pin" label="4-digit PIN" value={pin} onChange={setPin} />
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn btn-yellow btn-big" type="submit" disabled={busy}>Sign in</button>
        <p className="muted" style={{ textAlign: "center", margin: 0 }}>
          New here? <Link to="/signup"><strong>Create an account</strong></Link>
        </p>
        <p className="muted" style={{ textAlign: "center", margin: 0, fontSize: 13 }}>
          Forgot your PIN? Ask an elder or the manager to reset it.
        </p>
      </form>
    </div>
  );
}
