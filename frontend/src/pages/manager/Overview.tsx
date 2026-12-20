import { useEffect, useState } from "react";
import { api } from "../../api/client";
import type { Week } from "../../api/types";
import { DashboardLayout, MANAGER_NAV } from "../../components/DashboardLayout";

interface OverviewData {
  members: { total: number; male: number; female: number };
  last_sunday: Week;
  blocked_last_sunday: number;
  weeks: Week[];
}

export function shortDate(d: string) {
  return new Date(d + "T00:00:00").toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

export function Tile({ label, value, yellow }: { label: string; value: number | string; yellow?: boolean }) {
  return <div className={yellow ? "tile tile-yellow" : "tile"}><span className="label">{label}</span><strong className="value">{value}</strong></div>;
}

/** Bar chart of total attendance, oldest Sunday on the left. */
export function AttendanceChart({ weeks }: { weeks: Week[] }) {
  const ordered = [...weeks].reverse();
  const max = Math.max(1, ...ordered.map((w) => w.total));
  const summary = ordered.map((w) => `${shortDate(w.date)}: ${w.total}`).join(", ");
  return (
    <div>
      <div className="chart" role="img" aria-label={`Attendance for the last ${weeks.length} Sundays. ${summary}`}>
        {ordered.map((w) => (
          <div key={w.date} className="chart-col" tabIndex={0}>
            <span className="tip">{w.total} ({w.male} M · {w.female} F)</span>
            <div className="chart-bar" style={{ height: `${(w.total / max) * 85}%` }} />
          </div>
        ))}
      </div>
      <div className="chart-labels" aria-hidden="true">{ordered.map((w) => <span key={w.date}>{shortDate(w.date)}</span>)}</div>
    </div>
  );
}

export function Overview() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { api<OverviewData>("/reports/overview").then(setData).catch(() => setError("Could not load the overview.")); }, []);
  return (
    <DashboardLayout nav={MANAGER_NAV} kicker="Manager" title="Overview">
      {error && <p className="error" role="alert">{error}</p>}
      {data && (
        <>
          <div className="tiles">
            <Tile label="Members" value={data.members.total} />
            <Tile label="Male members" value={data.members.male} />
            <Tile label="Female members" value={data.members.female} />
            <Tile label="Last Sunday" value={data.last_sunday.total} yellow />
            <Tile label="Blocked (too far)" value={data.blocked_last_sunday} />
          </div>
          <section className="section">
            <h2>Attendance, last 8 Sundays</h2>
            <AttendanceChart weeks={data.weeks} />
          </section>
        </>
      )}
    </DashboardLayout>
  );
}
