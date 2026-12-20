import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { api, ApiError } from "../../api/client";
import type { User } from "../../api/types";
import { useAuth } from "../../auth/AuthContext";
import { Avatar } from "../../components/Avatar";
import { MemberLayout } from "../../components/MemberLayout";
import { BackIcon } from "../../components/Icons";

/** Profile: change photo, sign out. */
export function Profile() {
  const { user, setUser, logout } = useAuth();
  const navigate = useNavigate();
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  async function upload(file: File | undefined) {
    if (!file) return;
    setMsg(""); setError("");
    const form = new FormData();
    form.append("file", file);
    try {
      setUser(await api<User>("/users/me/photo", { method: "POST", form }));
      setMsg("Photo saved.");
    } catch (e) {
      setError(e instanceof ApiError ? e.text : "Could not save the photo.");
    }
  }

  if (!user) return null;
  return (
    <MemberLayout>
      <Link to="/home" className="back-link"><BackIcon size={22} /> Back</Link>
      <div className="card pad" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14, textAlign: "center" }}>
        <Avatar name={user.full_name} photoUrl={user.photo_url} size={140} />
        <h1 style={{ justifyContent: "center" }}>{user.full_name}</h1>
        <span className="muted">{user.phone} · {user.gender === "male" ? "Male" : "Female"}</span>
        <label className="btn btn-yellow btn-big" style={{ cursor: "pointer" }}>
          Choose a photo
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => upload(e.target.files?.[0])} />
        </label>
        {msg && <p className="ok" role="status">{msg}</p>}
        {error && <p className="error" role="alert">{error}</p>}
        <button type="button" className="btn btn-outline btn-big" onClick={() => { logout(); navigate("/"); }}>Sign out</button>
      </div>
    </MemberLayout>
  );
}
