import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { ApiError } from "../../api/client";
import { homeFor, useAuth } from "../../auth/AuthContext";
import { ChurchIcon } from "../../components/Icons";
import { SIGNING_IN_MS } from "../../lib/motion";
import { PhoneField, PinField } from "./PublicHeader";

/** "Signing you in…": blurred church photo with a small church travelling along a dotted path. */
function SigningIn() {
  return (
    <div className="signing-in" role="status">
      <div className="signing-path" aria-hidden="true">
        <span className="signing-dots" />
        <span className="signing-icon"><ChurchIcon size={30} /></span>
      </div>
      <strong>Signing you in…</strong>
      <span>Getting your church page ready</span>
    </div>
  );
}

export function SignIn() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [signing, setSigning] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const user = await login(phone, pin);
      setSigning(true);
      setTimeout(() => navigate(homeFor(user.role), { replace: true }), SIGNING_IN_MS);
    } catch (err) {
      if (err instanceof ApiError && err.status === 423) setError(err.text);
      else if (err instanceof ApiError && err.status === 401) setError("Wrong phone number or PIN.");
      else setError(err instanceof ApiError ? err.text : "Something went wrong. Please try again.");
      setBusy(false);
    }
  }

  return (
    <div className="public auth-page">
      {signing && <SigningIn />}
      <div className="auth-hero">
        <img className="photo" src="/welcome.jpg" alt="" />
        <img className="logo-circle" src="/logo.jpg" alt="House of Power Ministry International logo" width={64} height={64} />
      </div>
      <form className="auth-card rise" onSubmit={submit}>
        <h1>Welcome back</h1>
        <p className="muted" style={{ margin: 0, textAlign: "center" }}>Sign in to mark Sunday attendance and watch services.</p>
        <PhoneField value={phone} onChange={setPhone} />
        <PinField id="pin" label="4-digit PIN" value={pin} onChange={setPin} />
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn btn-navy btn-big" type="submit" disabled={busy}>Sign in</button>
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
