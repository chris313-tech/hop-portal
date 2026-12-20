import { useEffect, useState } from "react";
import { api } from "../../api/client";
import type { DeletedItem } from "../../api/types";
import { DashboardLayout, MANAGER_NAV } from "../../components/DashboardLayout";
import { errorText } from "../admin/AdminVideos";

const KIND_LABEL = { user: "Person", video: "Video", announcement: "Announcement", photo: "Picture" };

/** Items deleted in the last 30 days; the manager can bring them back. */
export function Deleted() {
  const [items, setItems] = useState<DeletedItem[] | null>(null);
  const [error, setError] = useState("");
  const load = () => api<DeletedItem[]>("/deleted").then(setItems).catch(() => setError("Could not load deleted items."));
  useEffect(() => { load(); }, []);

  async function restore(d: DeletedItem) {
    setError("");
    try {
      await api(`/deleted/${d.kind}/${d.id}/restore`, { method: "POST" });
      await load();
    } catch (e) {
      setError(errorText(e, "Could not restore."));
    }
  }

  return (
    <DashboardLayout nav={MANAGER_NAV} kicker="Manager" title="Deleted items">
      {error && <p className="error" role="alert">{error}</p>}
      <section className="section">
        {items?.length === 0 && <p className="muted">Nothing deleted in the last 30 days.</p>}
        {!!items?.length && (
          <table className="t">
            <thead><tr><th>What</th><th>Name</th><th>Deleted</th><th>Can restore until</th><th></th></tr></thead>
            <tbody>
              {items.map((d) => (
                <tr key={`${d.kind}-${d.id}`}>
                  <td><span className="chip">{KIND_LABEL[d.kind]}</span></td>
                  <td>{d.label}</td>
                  <td>{new Date(d.deleted_at).toLocaleDateString()}</td>
                  <td>{new Date(d.restore_until).toLocaleDateString()}</td>
                  <td><button type="button" className="btn btn-outline" aria-label={`Restore ${d.label}`} onClick={() => restore(d)}>Restore</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </DashboardLayout>
  );
}
