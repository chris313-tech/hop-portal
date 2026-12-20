import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, assetUrl } from "../../api/client";
import type { Photo } from "../../api/types";
import { DashboardLayout } from "../../components/DashboardLayout";
import { ConfirmDelete } from "../../components/ConfirmDelete";
import { useAuth } from "../../auth/AuthContext";
import { adminNav, errorText } from "./AdminVideos";

/** Elders upload church pictures (kept on the church's server) and remove wrong ones. */
export function AdminPhotos() {
  const { user } = useAuth();
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [caption, setCaption] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const load = () => api<Photo[]>("/photos").then(setPhotos).catch(() => setError("Could not load the pictures."));
  useEffect(() => { load(); }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!files.length) { setError("Choose at least one picture."); return; }
    setError(""); setDone(""); setBusy(true);
    let ok = 0;
    try {
      for (const f of files) {
        const form = new FormData();
        form.append("file", f);
        form.append("caption", caption);
        await api<Photo>("/photos", { method: "POST", form });
        ok += 1;
      }
      setFiles([]); setCaption("");
      if (input.current) input.current.value = "";
    } catch (err) {
      setError(errorText(err, "Could not upload the picture."));
    } finally {
      if (ok) setDone(`${ok} picture${ok > 1 ? "s" : ""} uploaded. Members can see ${ok > 1 ? "them" : "it"} now.`);
      setBusy(false);
      await load();
    }
  }

  return (
    <DashboardLayout nav={adminNav(user?.role)} kicker="Administration" title="Photos">
      <form className="section form-grid" onSubmit={submit}>
        <h2>Add pictures</h2>
        <label>Choose pictures
          <input ref={input} type="file" accept="image/*" multiple onChange={(e) => setFiles(Array.from(e.target.files ?? []))} />
        </label>
        <label>Caption (optional)<input value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={200} placeholder="e.g. Harvest Sunday" /></label>
        {error && <p className="error" role="alert">{error}</p>}
        {done && <p className="ok" role="status">{done}</p>}
        <button className="btn btn-yellow" disabled={busy}>{busy ? "Uploading…" : "Upload"}</button>
      </form>
      <section className="section">
        <h2>Pictures members can see ({photos.length})</h2>
        {photos.length === 0 ? <p className="muted">No pictures yet.</p> : (
          <div className="admin-photo-grid">
            {photos.map((p) => (
              <figure key={p.id} className="admin-photo">
                <img src={assetUrl(p.url) ?? ""} alt="" loading="lazy" />
                <figcaption>
                  <span>{p.caption || <em className="muted">No caption</em>}</span>
                  <ConfirmDelete label={p.caption || "this picture"} onConfirm={async () => { await api(`/photos/${p.id}`, { method: "DELETE" }); await load(); }} />
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </section>
    </DashboardLayout>
  );
}
