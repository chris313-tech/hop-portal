import { useEffect, useState } from "react";
import { api } from "../../api/client";
import { MemberLayout } from "../../components/MemberLayout";
import { CalendarIcon, CrossIcon, TickIcon } from "../../components/Icons";

interface Mine { attended: number; total: number; weeks: { date: string; present: boolean }[] }

function short(d: string) {
  return new Date(d + "T00:00:00").toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

/** The member's last 8 Sundays as big ticks and crosses. */
export function MySundays() {
  const [data, setData] = useState<Mine | null>(null);
  useEffect(() => { api<Mine>("/checkins/me").then(setData).catch(() => {}); }, []);
  return (
    <MemberLayout>
      <div className="page-head">
        <span className="page-icon"><CalendarIcon size={26} /></span>
        <div><h1>My Sundays</h1><span className="muted">The last 8 Sundays</span></div>
      </div>
      {!data ? <p className="muted">Loading…</p> : (
        <>
          <div className="card pad" style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <span style={{ fontSize: 44, fontWeight: 800 }}>{data.attended} / {data.total}</span>
            <span style={{ fontWeight: 700, lineHeight: 1.4 }}>Sundays you came to church</span>
          </div>
          <div className="card sunday-grid">
            {[...data.weeks].reverse().map((w) => (
              <div key={w.date} className="sunday">
                <span className="sunday-dot" role="img" aria-label={`${w.present ? "Present" : "Absent"} ${short(w.date)}`}
                  style={{ background: w.present ? "var(--teal)" : "var(--line)" }}>
                  {w.present ? <TickIcon size={32} color="#fff" width={3} /> : <CrossIcon size={28} color="#55607A" width={3} />}
                </span>
                {short(w.date)}
              </div>
            ))}
          </div>
          <div className="row-end" style={{ justifyContent: "center", gap: 20, fontWeight: 700 }}>
            <span><span className="sunday-dot" style={{ display: "inline-block", width: 16, height: 16, background: "var(--teal)", verticalAlign: "middle" }} /> Came</span>
            <span><span className="sunday-dot" style={{ display: "inline-block", width: 16, height: 16, background: "var(--line)", verticalAlign: "middle" }} /> Missed</span>
          </div>
        </>
      )}
    </MemberLayout>
  );
}
