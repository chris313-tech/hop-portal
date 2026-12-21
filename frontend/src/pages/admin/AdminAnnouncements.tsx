import { useEffect, useState, type FormEvent } from "react";
import { api } from "../../api/client";
import type { Announcement } from "../../api/types";
import { DashboardLayout } from "../../components/DashboardLayout";
import { ConfirmDelete } from "../../components/ConfirmDelete";
import { VoicePlayer } from "../../components/VoicePlayer";
import { VoiceRecorder } from "../../components/VoiceRecorder";
import { useAuth } from "../../auth/AuthContext";
import { adminNav, errorText } from "./AdminVideos";

/** Admin: post announcements, written or spoken (members see them in the Messages pop-up). */
export function AdminAnnouncements() {
  const { user } = useAuth();
  const [items, setItems] = useState<Announcement[] | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [voiceTitle, setVoiceTitle] = useState("");
  const [recorded, setRecorded] = useState<File | null>(null);
  const [chosen, setChosen] = useState<File | null>(null);
  const [voiceKey, setVoiceKey] = useState(0);
  const [voiceError, setVoiceError] = useState("");
  const [voiceDone, setVoiceDone] = useState("");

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

  const voiceFile = chosen ?? recorded;

  async function postVoice() {
    if (!voiceFile) return;
    setVoiceError(""); setVoiceDone(""); setBusy(true);
    try {
      const form = new FormData();
      form.append("title", voiceTitle);
      form.append("file", voiceFile, voiceFile.name);
      await api("/announcements/voice", { method: "POST", form });
      setVoiceTitle(""); setRecorded(null); setChosen(null); setVoiceKey((k) => k + 1);
      setVoiceDone("Voice message posted.");
      await load();
    } catch (err) {
      setVoiceError(errorText(err, "Could not post the voice message."));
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
      <section className="section form-grid" aria-labelledby="voice-h">
        <h2 id="voice-h">Voice message</h2>
        <p className="muted" style={{ margin: 0 }}>Speak your announcement. Members who cannot read press Play to hear it.</p>
        <label>What is it about? (optional)<input value={voiceTitle} onChange={(e) => setVoiceTitle(e.target.value)} maxLength={120} placeholder="e.g. Sunday reminder" /></label>
        <VoiceRecorder key={voiceKey} onChange={setRecorded} />
        <label>Or choose a sound file
          <input key={voiceKey} type="file" accept="audio/*" onChange={(e) => setChosen(e.target.files?.[0] ?? null)} />
        </label>
        {voiceError && <p className="error" role="alert">{voiceError}</p>}
        {voiceDone && <p className="ok" role="status">{voiceDone}</p>}
        <button type="button" className="btn btn-yellow" disabled={busy || !voiceFile} onClick={postVoice}>Post voice message</button>
      </section>
      <section className="section">
        <h2>Posted</h2>
        {items?.length === 0 && <p className="muted">No announcements yet.</p>}
        {items?.map((a) => (
          <article key={a.id} className="feed-item">
            <div>
              <strong>{a.title}</strong>
              {a.audio_url ? <VoicePlayer src={a.audio_url} title={a.title} /> : <p>{a.body}</p>}
              <span className="muted">{a.author} · {new Date(a.created_at).toLocaleString()}</span>
            </div>
            <ConfirmDelete label={a.title} onConfirm={async () => { await api(`/announcements/${a.id}`, { method: "DELETE" }); await load(); }} />
          </article>
        ))}
      </section>
    </DashboardLayout>
  );
}
