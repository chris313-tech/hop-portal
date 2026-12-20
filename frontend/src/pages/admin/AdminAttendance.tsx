import { useEffect, useState } from "react";
import { api } from "../../api/client";
import type { Today, TodayPerson } from "../../api/types";
import { DashboardLayout } from "../../components/DashboardLayout";
import { Avatar } from "../../components/Avatar";
import { useAuth } from "../../auth/AuthContext";
import { adminNav } from "./AdminVideos";

function PeopleTable({ label, people }: { label: string; people: TodayPerson[] }) {
  return (
    <section className="section">
      <h2 className="group-head">{label} ({people.length})</h2>
      <table className="t" aria-label={label}>
        <thead><tr><th>Name</th><th>Time</th><th>Distance</th></tr></thead>
        <tbody>
          {people.map((p) => (
            <tr key={p.user_id}>
              <td><Avatar name={p.full_name} photoUrl={p.photo_url} size={28} /> {p.full_name}</td>
              <td>{new Date(p.checked_in_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</td>
              <td>{Math.round(p.distance_m)} m</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/** Live list of who pressed Present today, grouped by gender. Refreshes every 30 s. */
export function AdminAttendance() {
  const { user } = useAuth();
  const [today, setToday] = useState<Today | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = () => api<Today>("/checkins/today").then((t) => { setToday(t); setError(""); }).catch(() => setError("Could not load attendance."));
    load();
    const id = setInterval(load, 30000);
    return () => clearInterval(id);
  }, []);

  return (
    <DashboardLayout nav={adminNav(user?.role)} kicker="Administration" title="Today's attendance">
      {error && <p className="error" role="alert">{error}</p>}
      {today && (
        <>
          <div className="tiles">
            <div className="tile"><span className="label">Males present</span><strong className="value">{today.male_count}</strong></div>
            <div className="tile"><span className="label">Females present</span><strong className="value">{today.female_count}</strong></div>
            <div className="tile tile-yellow"><span className="label">Total present</span><strong className="value">{today.total}</strong></div>
          </div>
          <PeopleTable label="Males" people={today.males} />
          <PeopleTable label="Females" people={today.females} />
          <p className="muted">Updates every 30 seconds.</p>
        </>
      )}
    </DashboardLayout>
  );
}
