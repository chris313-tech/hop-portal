import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { api, ApiError } from "../../api/client";
import type { User } from "../../api/types";
import { useAuth } from "../../auth/AuthContext";
import { Avatar } from "../../components/Avatar";
import { MemberLayout } from "../../components/MemberLayout";
import { Sheet } from "../../components/Sheet";
import { toast } from "../../components/Toast";
import { BackIcon, CalendarIcon, ChevronIcon, LockIcon, LogoutIcon } from "../../components/Icons";
import { streak, useMySundays } from "./churchData";
import { InstallApp } from "../../components/InstallApp";

function ChangePin({ onClose }: { onClose: () => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const digits = (v: string) => v.replace(/\D/g, "").slice(0, 4);

  async function save(e: FormEvent) {
    e.preventDefault();
    setError(""); setBusy(true);
    try {
      await api("/users/me/pin", { method: "POST", body: { current_pin: current, new_pin: next } });
      toast("PIN changed. Use your new PIN next time.");
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.text : "Could not change the PIN.");
      setBusy(false);
    }
  }

  return (
    <Sheet title="Change my PIN" onClose={onClose}>
      <form className="form-grid" style={{ maxWidth: "none" }} onSubmit={save}>
        <label>Current PIN
          <input type="password" inputMode="numeric" value={current} onChange={(e) => setCurrent(digits(e.target.value))} required pattern="\d{4}" className="pin-input" />
        </label>
        <label>New PIN
          <input type="password" inputMode="numeric" value={next} onChange={(e) => setNext(digits(e.target.value))} required pattern="\d{4}" className="pin-input" />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn btn-navy btn-big" style={{ justifySelf: "stretch" }} disabled={busy}>Save new PIN</button>
      </form>
    </Sheet>
  );
}

/** Profile: photo, Sunday summary, settings list. */
export function Profile() {
  const { user, setUser, logout } = useAuth();
  const navigate = useNavigate();
  const sundays = useMySundays();
  const [error, setError] = useState("");
  const [pinOpen, setPinOpen] = useState(false);

  async function upload(file: File | undefined) {
    if (!file) return;
    setError("");
    const form = new FormData();
    form.append("file", file);
    try {
      setUser(await api<User>("/users/me/photo", { method: "POST", form }));
      toast("Photo saved.");
    } catch (e) {
      setError(e instanceof ApiError ? e.text : "Could not save the photo.");
    }
  }

  if (!user) return null;
  return (
    <MemberLayout>
      <Link to="/home" className="back-link"><BackIcon size={22} /> Back</Link>
      <div className="profile-head">
        <Avatar name={user.full_name} photoUrl={user.photo_url} size={120} />
        <h1>{user.full_name}</h1>
        <span className="muted">{user.phone} · {user.gender === "male" ? "Male" : "Female"}</span>
        <label className="btn btn-outline pill-btn">
          Choose a photo
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => upload(e.target.files?.[0])} />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
      </div>

      {sundays && (
        <ul className="stats card" aria-label="My Sundays summary">
          <li><strong>{sundays.attended}</strong><span>Came</span></li>
          <li><strong>{sundays.total - sundays.attended}</strong><span>Missed</span></li>
          <li><strong>{streak(sundays)}</strong><span>In a row</span></li>
        </ul>
      )}

      <div className="card settings-list">
        <span className="list-title">My account</span>
        <Link to="/sundays" className="list-row"><span className="row-icon"><CalendarIcon size={20} /></span>My Sundays<ChevronIcon size={18} /></Link>
        <button type="button" className="list-row" onClick={() => setPinOpen(true)}><span className="row-icon"><LockIcon size={20} /></span>Change my PIN<ChevronIcon size={18} /></button>
        <button type="button" className="list-row danger" onClick={() => { logout(); navigate("/"); }}><span className="row-icon"><LogoutIcon size={20} /></span>Sign out<ChevronIcon size={18} /></button>
      </div>
      <InstallApp className="btn btn-yellow btn-big" />
      {pinOpen && <ChangePin onClose={() => setPinOpen(false)} />}
    </MemberLayout>
  );
}
