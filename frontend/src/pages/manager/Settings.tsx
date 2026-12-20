import { useEffect, useState, type FormEvent } from "react";
import { api } from "../../api/client";
import type { ChurchSettings } from "../../api/types";
import { DashboardLayout, MANAGER_NAV } from "../../components/DashboardLayout";
import { getPosition } from "../../lib/geolocation";
import { errorText } from "../admin/AdminVideos";

/** Church point, check-in radius and Sunday hours. */
export function Settings() {
  const [s, setS] = useState<ChurchSettings | null>(null);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [locating, setLocating] = useState(false);

  useEffect(() => { api<ChurchSettings>("/settings").then(setS).catch(() => setError("Could not load settings.")); }, []);
  if (!s) return <DashboardLayout nav={MANAGER_NAV} kicker="Manager" title="Church settings">{error && <p className="error" role="alert">{error}</p>}</DashboardLayout>;

  const set = (k: keyof ChurchSettings, v: string) =>
    setS({ ...s, [k]: k === "start_time" || k === "end_time" ? v : Number(v) });

  async function useMine() {
    setError(""); setLocating(true);
    try {
      const p = await getPosition();
      setS((cur) => cur && { ...cur, church_lat: Number(p.lat.toFixed(6)), church_lng: Number(p.lng.toFixed(6)) });
      setDone(`Location found (accurate to about ${Math.round(p.accuracy_m)} m). Press Save settings to keep it.`);
    } catch {
      setError("Could not get your location. Allow location access and try again.");
    } finally {
      setLocating(false);
    }
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    setError(""); setDone("");
    try {
      setS(await api<ChurchSettings>("/settings", { method: "PUT", body: s }));
      setDone("Settings saved.");
    } catch (err) {
      setError(errorText(err, "Could not save settings."));
    }
  }

  return (
    <DashboardLayout nav={MANAGER_NAV} kicker="Manager" title="Church settings">
      <form className="section form-grid" onSubmit={save}>
        <h2>Church location</h2>
        <p className="muted">Stand inside the church and press "Use my location".</p>
        <button type="button" className="btn btn-outline" onClick={useMine} disabled={locating}>{locating ? "Finding you…" : "Use my location"}</button>
        <label>Latitude<input type="number" step="any" value={s.church_lat} onChange={(e) => set("church_lat", e.target.value)} /></label>
        <label>Longitude<input type="number" step="any" value={s.church_lng} onChange={(e) => set("church_lng", e.target.value)} /></label>
        <label>Check-in distance (metres)<input type="number" value={s.radius_m} onChange={(e) => set("radius_m", e.target.value)} /></label>
        <h2>Sunday check-in hours</h2>
        <label>Opens at<input type="time" value={s.start_time} onChange={(e) => set("start_time", e.target.value)} /></label>
        <label>Closes at<input type="time" value={s.end_time} onChange={(e) => set("end_time", e.target.value)} /></label>
        {error && <p className="error" role="alert">{error}</p>}
        {done && <p className="ok" role="status">{done}</p>}
        <button className="btn btn-yellow">Save settings</button>
      </form>
    </DashboardLayout>
  );
}
