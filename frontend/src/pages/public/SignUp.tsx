import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { api, ApiError } from "../../api/client";
import type { Gender, User } from "../../api/types";
import { useAuth } from "../../auth/AuthContext";
import { PersonIcon } from "../../components/Icons";
import { PhoneField, PinField, PublicHeader } from "./PublicHeader";

export function SignUp() {
  const { signup, setUser } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [gender, setGender] = useState<Gender | null>(null);
  const [pin, setPin] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!gender) { setError("Choose Male or Female"); return; }
    if (pin.length !== 4) { setError("Your PIN must be 4 numbers"); return; }
    setBusy(true);
    try {
      await signup({ full_name: name.trim(), phone, gender, pin });
      if (photo) {
        const form = new FormData();
        form.append("file", photo);
        try { setUser(await api<User>("/users/me/photo", { method: "POST", form })); } catch { /* can add later in Profile */ }
      }
      navigate("/home", { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.text : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const option = (value: Gender, label: string) => (
    <label className={`gender-option${gender === value ? " selected" : ""}`}>
      <input type="radio" name="gender" value={value} checked={gender === value} onChange={() => setGender(value)} />
      <PersonIcon size={30} />
      {label}
    </label>
  );

  return (
    <div className="public">
      <PublicHeader subtitle="Join the church family online." />
      <form className="public-body" onSubmit={submit}>
        <h2>Create an account</h2>
        <div className="field">
          <label htmlFor="full_name">Full name</label>
          <input id="full_name" autoComplete="name" placeholder="e.g. Ama Mensah" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} />
        </div>
        <PhoneField value={phone} onChange={setPhone} />
        <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend>Gender</legend>
          <div className="gender-grid">{option("male", "Male")}{option("female", "Female")}</div>
        </fieldset>
        <PinField id="pin" label="Choose a 4-digit PIN" value={pin} onChange={setPin} />
        <div className="field">
          <label htmlFor="photo">Your photo (optional)</label>
          <input id="photo" type="file" accept="image/*" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} style={{ paddingTop: 10 }} />
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn btn-yellow btn-big" type="submit" disabled={busy}>Create my account</button>
        <p className="muted" style={{ textAlign: "center", margin: 0 }}>
          Already a member? <Link to="/signin"><strong>Sign in</strong></Link>
        </p>
      </form>
    </div>
  );
}
