import { useState } from "react";

/** A Delete button that asks "Are you sure?" before calling onConfirm. */
export function ConfirmDelete({ label, onConfirm }: { label: string; onConfirm: () => Promise<void> | void }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function yes() {
    setBusy(true);
    setError("");
    try {
      await onConfirm();
      setOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className="btn-danger-link" aria-label={`Delete ${label}`} onClick={() => setOpen(true)}>Delete</button>
      {open && (
        <div className="modal-backdrop">
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
            <h2 id="confirm-title">Are you sure you want to delete {label}?</h2>
            <p>The manager can restore it within 30 days.</p>
            {error && <p className="error" role="alert">{error}</p>}
            <div className="row-end">
              <button type="button" className="btn btn-outline" onClick={() => setOpen(false)} disabled={busy}>No, keep it</button>
              <button type="button" className="btn btn-danger" onClick={yes} disabled={busy}>Yes, delete</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
