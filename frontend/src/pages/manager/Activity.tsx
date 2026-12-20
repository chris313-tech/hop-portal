import { useEffect, useState } from "react";
import { api } from "../../api/client";
import type { ActivityItem } from "../../api/types";
import { DashboardLayout, MANAGER_NAV } from "../../components/DashboardLayout";

const KINDS: [string, string][] = [
  ["", "All"], ["attendance", "Attendance"], ["new_member", "New members"],
  ["video", "Videos"], ["photo", "Pictures"], ["announcement", "Announcements"], ["members", "Members & roles"],
];

/** Everything happening in the church portal, newest first. */
export function Activity() {
  const [kind, setKind] = useState("");
  const [items, setItems] = useState<ActivityItem[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api<ActivityItem[]>(`/reports/activity${kind ? `?kind=${kind}` : ""}`).then(setItems).catch(() => setError("Could not load activity."));
  }, [kind]);
  return (
    <DashboardLayout nav={MANAGER_NAV} kicker="Manager" title="Activity">
      <div className="filters">
        {KINDS.map(([k, label]) => (
          <button key={k} type="button" className={k === kind ? "chip admin" : "chip"} aria-pressed={k === kind} onClick={() => setKind(k)}>{label}</button>
        ))}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <section className="section">
        {items?.length === 0 && <p className="muted">Nothing here yet.</p>}
        {items?.map((a, i) => (
          <div key={i} className="feed-item">
            <span>{a.text}</span>
            <span className="muted">{new Date(a.created_at).toLocaleString()}</span>
          </div>
        ))}
      </section>
    </DashboardLayout>
  );
}
