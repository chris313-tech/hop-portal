import { useEffect, useState, type FormEvent } from "react";
import { api } from "../../api/client";
import type { MemberRow, Role } from "../../api/types";
import { DashboardLayout } from "../../components/DashboardLayout";
import { toast } from "../../components/Toast";
import { Avatar } from "../../components/Avatar";
import { ConfirmDelete } from "../../components/ConfirmDelete";
import { useAuth } from "../../auth/AuthContext";
import { adminNav, errorText } from "../admin/AdminVideos";

function ResetPin({ person, onDone }: { person: MemberRow; onDone: (msg: string) => void }) {
  const [open, setOpen] = useState(false);
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  async function save(e: FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await api(`/users/${person.id}/reset-pin`, { method: "POST", body: { pin } });
      setOpen(false); setPin("");
      const msg = `New PIN saved for ${person.full_name}. Tell them the new PIN.`;
      setSaved(msg);
      toast(msg);
      onDone(msg);
    } catch (err) {
      setError(errorText(err, "Could not reset the PIN."));
    }
  }
  return (
    <>
      <button type="button" className="link-btn" aria-label={`Reset PIN for ${person.full_name}`} onClick={() => { setSaved(""); setOpen(true); }}>Reset PIN</button>
      {saved && <span className="ok saved-note">✓ New PIN saved</span>}
      {open && (
        <div className="modal-backdrop">
          <form className="modal" role="dialog" aria-modal="true" aria-label="Reset PIN" onSubmit={save}>
            <h2>Reset PIN for {person.full_name}</h2>
            <label>New 4-digit PIN
              <input inputMode="numeric" maxLength={4} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))} required pattern="\d{4}" />
            </label>
            {error && <p className="error" role="alert">{error}</p>}
            <div className="row-end">
              <button type="button" className="btn btn-outline" onClick={() => setOpen(false)}>Cancel</button>
              <button className="btn btn-yellow">Save new PIN</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

/** Everyone in the church: search, change role (manager only), reset PIN, delete. */
export function Members() {
  const { user } = useAuth();
  const isManager = user?.role === "manager";
  /** Admins may act on members only; the manager on anyone but themselves. */
  const mayAct = (p: MemberRow) => p.id !== user?.id && (isManager || p.role === "member");
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<MemberRow[] | null>(null);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  const load = (query: string) =>
    api<MemberRow[]>(`/users${query ? `?q=${encodeURIComponent(query)}` : ""}`).then(setRows).catch(() => setError("Could not load members."));
  useEffect(() => {
    const t = setTimeout(() => load(q), q ? 250 : 0);
    return () => clearTimeout(t);
  }, [q]);

  async function changeRole(p: MemberRow, role: Role) {
    setError(""); setDone("");
    try {
      await api(`/users/${p.id}/role`, { method: "PATCH", body: { role } });
      setDone(`${p.full_name} is now ${role}.`);
      await load(q);
    } catch (err) {
      setError(errorText(err, "Could not change the role."));
    }
  }

  return (
    <DashboardLayout nav={adminNav(user?.role)} kicker={isManager ? "Manager" : "Administration"} title={isManager ? "Members & roles" : "Members"}>
      <label className="form-grid">Search by name or phone<input value={q} onChange={(e) => setQ(e.target.value)} /></label>
      {error && <p className="error" role="alert">{error}</p>}
      {done && <p className="ok" role="status">{done}</p>}
      <section className="section">
        {rows?.length === 0 && <p className="muted">No one found.</p>}
        {!!rows?.length && (
          <table className="t t-cards">
            <thead><tr><th>Name</th><th>Phone</th><th>Gender</th><th>Role</th><th>Sundays (of 8)</th><th></th></tr></thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id}>
                  <td className="cell-name"><span className="person"><Avatar name={p.full_name} photoUrl={p.photo_url} size={36} /> <strong>{p.full_name}</strong></span></td>
                  <td data-label="Phone">{p.phone}</td>
                  <td data-label="Gender">{p.gender === "male" ? "Male" : "Female"}</td>
                  <td data-label="Role">
                    {!isManager || p.id === user?.id ? <span className="chip manager">{p.role}</span> : (
                      <select aria-label={`Role for ${p.full_name}`} value={p.role} onChange={(e) => changeRole(p, e.target.value as Role)}>
                        <option value="member">member</option>
                        <option value="admin">admin</option>
                        <option value="manager">manager</option>
                      </select>
                    )}
                  </td>
                  <td data-label="Sundays (of 8)">{p.attended_8wk}</td>
                  <td className="cell-actions">
                    {mayAct(p) && (
                      <>
                        <ResetPin person={p} onDone={setDone} />{" "}
                        <ConfirmDelete label={p.full_name} onConfirm={async () => { await api(`/users/${p.id}`, { method: "DELETE" }); await load(q); }} />
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </DashboardLayout>
  );
}
