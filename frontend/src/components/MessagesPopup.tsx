import { useCallback, useEffect, useState } from "react";
import { api } from "../api/client";
import type { Announcement } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { ConfirmDelete } from "./ConfirmDelete";
import { BellIcon } from "./Icons";

function when(iso: string) {
  return new Date(iso + (iso.endsWith("Z") ? "" : "Z")).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
}

/** Bell button with unread badge; opens the messages (announcements) pop-up. */
export function MessagesButton() {
  const { user } = useAuth();
  const canDelete = user?.role === "admin" || user?.role === "manager";
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Announcement[] | null>(null);

  const loadCount = useCallback(async () => {
    try { setCount((await api<{ count: number }>("/announcements/unread-count")).count); } catch { /* offline */ }
  }, []);

  useEffect(() => {
    void loadCount();
    const t = setInterval(loadCount, 60000);
    return () => clearInterval(t);
  }, [loadCount]);

  async function show() {
    setOpen(true);
    try {
      setItems(await api<Announcement[]>("/announcements"));
      await api("/announcements/read", { method: "POST" });
      setCount(0);
    } catch {
      setItems((prev) => prev ?? []);
    }
  }

  return (
    <>
      <button type="button" className="msg-btn" onClick={show} aria-label={count ? `Messages, ${count} new` : "Messages"}>
        <BellIcon size={24} />
        {count > 0 && <span className="badge" aria-hidden="true">{count}</span>}
      </button>
      {open && (
        <div className="modal-backdrop" onClick={() => setOpen(false)}>
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="msgs-title" onClick={(e) => e.stopPropagation()}>
            <div className="section-head">
              <h2 id="msgs-title">Messages</h2>
              <button type="button" className="btn btn-outline" onClick={() => setOpen(false)}>Close</button>
            </div>
            {items === null && <p className="muted">Loading…</p>}
            {items?.length === 0 && <p className="muted">No messages yet.</p>}
            {items?.map((a) => (
              <article key={a.id} className="msg-item">
                <strong>{a.title}</strong>
                <span style={{ whiteSpace: "pre-line", lineHeight: 1.5 }}>{a.body}</span>
                <span className="muted" style={{ fontSize: 12 }}>{when(a.created_at)} · {a.author}</span>
                {canDelete && (
                  <div className="row-end">
                    <ConfirmDelete label={a.title} onConfirm={async () => {
                      await api(`/announcements/${a.id}`, { method: "DELETE" });
                      setItems((cur) => cur?.filter((x) => x.id !== a.id) ?? null);
                    }} />
                  </div>
                )}
              </article>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
