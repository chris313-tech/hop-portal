import { useEffect, useState, type FormEvent } from "react";
import { ApiError, api } from "../../api/client";
import type { Video } from "../../api/types";
import { ADMIN_NAV, DashboardLayout, MANAGER_NAV } from "../../components/DashboardLayout";
import { ConfirmDelete } from "../../components/ConfirmDelete";
import { useAuth } from "../../auth/AuthContext";
import { serviceDate } from "../member/Videos";

function lastSunday() {
  const d = new Date();
  d.setDate(d.getDate() - d.getDay());
  return d.toLocaleDateString("en-CA");
}

export function adminNav(role?: string) {
  return role === "manager" ? MANAGER_NAV : ADMIN_NAV;
}

export function errorText(e: unknown, fallback: string) {
  return e instanceof ApiError ? e.text : fallback;
}

/** Admin: paste a YouTube link for Sunday's service; list and delete videos. */
export function AdminVideos() {
  const { user } = useAuth();
  const [videos, setVideos] = useState<Video[]>([]);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(lastSunday());
  const [preacher, setPreacher] = useState("");
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [busy, setBusy] = useState(false);

  const load = () => api<Video[]>("/videos").then(setVideos).catch(() => setError("Could not load the videos."));
  useEffect(() => { load(); }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(""); setDone(""); setBusy(true);
    try {
      await api<Video>("/videos", { method: "POST", body: { title, service_date: date, preacher, url } });
      setTitle(""); setPreacher(""); setUrl("");
      setDone("Video published. Members can watch it now.");
      await load();
    } catch (err) {
      setError(errorText(err, "Could not publish the video."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <DashboardLayout nav={adminNav(user?.role)} kicker="Administration" title="Service videos">
      <form className="section form-grid" onSubmit={submit}>
        <h2>Add this Sunday's service</h2>
        <label>Title<input value={title} onChange={(e) => setTitle(e.target.value)} required /></label>
        <label>Service date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></label>
        <label>Preacher<input value={preacher} onChange={(e) => setPreacher(e.target.value)} /></label>
        <label>YouTube link<input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://youtu.be/…" required /></label>
        {error && <p className="error" role="alert">{error}</p>}
        {done && <p className="ok" role="status">{done}</p>}
        <button className="btn btn-yellow" disabled={busy}>Publish video to members</button>
      </form>
      <section className="section">
        <h2>Published videos</h2>
        {videos.length === 0 ? <p className="muted">No videos yet.</p> : (
          <table className="t">
            <thead><tr><th>Video</th><th>Title</th><th>Sunday</th><th>Preacher</th><th></th></tr></thead>
            <tbody>
              {videos.map((v) => (
                <tr key={v.id}>
                  <td><img src={v.thumbnail_url} alt="" width={96} height={54} style={{ borderRadius: 6, objectFit: "cover" }} /></td>
                  <td>{v.title}</td>
                  <td>{serviceDate(v.service_date)}</td>
                  <td>{v.preacher}</td>
                  <td><ConfirmDelete label={v.title} onConfirm={async () => { await api(`/videos/${v.id}`, { method: "DELETE" }); await load(); }} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </DashboardLayout>
  );
}
