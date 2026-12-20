"""Manager reports: overview, attendance by gender, activity feed."""
import csv
import io
from datetime import date

from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import timeutil
from app.db import get_db
from app.deps import require_role
from app.models import Activity, BlockedCheckin, Checkin, User
from app.timeutil import last_sundays

router = APIRouter(prefix="/reports", tags=["reports"])
manager_only = require_role("manager")


def weekly(db: Session, weeks: int) -> list[dict]:
    days = last_sundays(weeks, timeutil.now_local().date())
    counts = db.execute(
        select(Checkin.sunday, Checkin.gender, func.count()).where(Checkin.sunday.in_(days))
        .group_by(Checkin.sunday, Checkin.gender)
    ).all()
    by = {(d, g): n for d, g, n in counts}
    out = []
    for d in days:
        m, f = by.get((d, "male"), 0), by.get((d, "female"), 0)
        out.append({"date": d.isoformat(), "male": m, "female": f, "total": m + f})
    return out


def _summary(rows: list[dict]):
    totals = {k: sum(r[k] for r in rows) for k in ("male", "female", "total")}
    n = len(rows) or 1
    averages = {k: round(v / n) for k, v in totals.items()}
    return totals, averages


@router.get("/attendance")
def attendance(weeks: int = Query(8, ge=1, le=104), actor=Depends(manager_only), db: Session = Depends(get_db)):
    rows = weekly(db, weeks)
    totals, averages = _summary(rows)
    return {"weeks": rows, "totals": totals, "averages": averages}


@router.get("/attendance.csv")
def attendance_csv(weeks: int = Query(8, ge=1, le=104), actor=Depends(manager_only), db: Session = Depends(get_db)):
    rows = weekly(db, weeks)
    totals, _ = _summary(rows)
    buf = io.StringIO()
    w = csv.writer(buf, lineterminator="\n")
    w.writerow(["Sunday", "Males", "Females", "Total"])
    for r in rows:
        w.writerow([r["date"], r["male"], r["female"], r["total"]])
    w.writerow(["Total", totals["male"], totals["female"], totals["total"]])
    return Response(buf.getvalue(), media_type="text/csv",
                    headers={"Content-Disposition": 'attachment; filename="hop-attendance.csv"'})


@router.get("/overview")
def overview(actor=Depends(manager_only), db: Session = Depends(get_db)):
    members = dict(db.execute(
        select(User.gender, func.count()).where(User.deleted_at.is_(None)).group_by(User.gender)
    ).all())
    rows = weekly(db, 8)
    last = rows[0]
    blocked = db.scalar(select(func.count()).select_from(BlockedCheckin).where(BlockedCheckin.sunday == date.fromisoformat(last["date"])))
    return {
        "members": {"total": sum(members.values()), "male": members.get("male", 0), "female": members.get("female", 0)},
        "last_sunday": last,
        "blocked_last_sunday": blocked,
        "weeks": rows,
    }


@router.get("/activity")
def activity(kind: str | None = None, limit: int = Query(100, ge=1, le=500),
             actor=Depends(manager_only), db: Session = Depends(get_db)):
    stmt = select(Activity)
    if kind:
        stmt = stmt.where(Activity.kind == kind)
    rows = db.scalars(stmt.order_by(Activity.created_at.desc(), Activity.id.desc()).limit(limit))
    return [{"kind": a.kind, "text": a.text, "created_at": a.created_at.isoformat()} for a in rows]
