import { useEffect, useState, type FormEvent } from "react";
import { api } from "../../api/client";
import type { Announcement } from "../../api/types";
import { DashboardLayout } from "../../components/DashboardLayout";
import { ConfirmDelete } from "../../components/ConfirmDelete";
import { useAuth } from "../../auth/AuthContext";
import { adminNav, errorText } from "./AdminVideos";

/** Admin: post announcements (members see them in the Messages pop-up). */
export function AdminAnnouncements() {
  const { user } = useAuth();
  const [items, setItems] = useState<Announcement[] | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = () => api<Announcement[]>("/announcements").then(setItems).catch(() => setError("Could not load announcements."));
  useEffect(() => { load(); }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(""); setBusy(true);
    try {
      await api("/announcements", { method: "POST", body: { title, body } });
      setTitle(""); setBody("");
      await load();
    } catch (err) {
      setError(errorText(err, "Could not post the announcement."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <DashboardLayout nav={adminNav(user?.role)} kicker="Administration" title="Announcements">
      <form className="section form-grid" onSubmit={submit}>
        <h2>New announcement</h2>
        <label>Heading<input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required /></label>
        <label>Message<textarea value={body} onChange={(e) => setBody(e.target.value)} rows={4} required /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn btn-yellow" disabled={busy}>Post announcement</button>
      </form>
      <section className="section">
        <h2>Posted</h2>
        {items?.length === 0 && <p className="muted">No announcements yet.</p>}
        {items?.map((a) => (
          <article key={a.id} className="feed-item">
            <div>
              <strong>{a.title}</strong>
              <p>{a.body}</p>
              <span className="muted">{a.author} · {new Date(a.created_at).toLocaleString()}</span>
            </div>
            <ConfirmDelete label={a.title} onConfirm={async () => { await api(`/announcements/${a.id}`, { method: "DELETE" }); await load(); }} />
          </article>
        ))}
      </section>
    </DashboardLayout>
  );
}
