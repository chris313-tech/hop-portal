import { useEffect, useState } from "react";
import { api, apiBlob } from "../../api/client";
import type { Week } from "../../api/types";
import { DashboardLayout, MANAGER_NAV } from "../../components/DashboardLayout";
import { serviceDate } from "../member/Videos";

type Sums = { male: number; female: number; total: number };
interface ReportData { weeks: Week[]; totals: Sums; averages: Sums }

/** Attendance per Sunday split into males and females, with totals and a CSV download. */
export function Report() {
  const [data, setData] = useState<ReportData | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { api<ReportData>("/reports/attendance?weeks=8").then(setData).catch(() => setError("Could not load the report.")); }, []);

  async function download() {
    try {
      const blob = await apiBlob("/reports/attendance.csv?weeks=8");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = "hop-attendance.csv";
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setError("Could not download the report.");
    }
  }

  return (
    <DashboardLayout nav={MANAGER_NAV} kicker="Manager" title="Attendance report"
      headerRight={<button type="button" className="btn btn-yellow" onClick={download}>Download as spreadsheet</button>}>
      {error && <p className="error" role="alert">{error}</p>}
      {data && (
        <section className="section">
          <table className="t">
            <thead><tr><th>Sunday</th><th>Males</th><th>Females</th><th>Total</th></tr></thead>
            <tbody>
              {data.weeks.map((w) => (
                <tr key={w.date}><td>{serviceDate(w.date)}</td><td>{w.male}</td><td>{w.female}</td><td><strong>{w.total}</strong></td></tr>
              ))}
            </tbody>
            <tfoot>
              <tr><th>Total</th><th>{data.totals.male}</th><th>{data.totals.female}</th><th>{data.totals.total}</th></tr>
              <tr><td className="muted">Average per Sunday</td><td>{data.averages.male}</td><td>{data.averages.female}</td><td>{data.averages.total}</td></tr>
            </tfoot>
          </table>
        </section>
      )}
    </DashboardLayout>
  );
}
