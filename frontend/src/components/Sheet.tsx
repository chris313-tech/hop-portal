import { useId, type ReactNode } from "react";

/** A panel that slides up from the bottom of the screen. Tap outside or Close to dismiss. */
export function Sheet({ title, onClose, children, headerRight }: {
  title: string; onClose: () => void; children: ReactNode; headerRight?: ReactNode;
}) {
  const id = useId();
  return (
    <div className="modal-backdrop sheet-backdrop" onClick={onClose}>
      <div className="modal sheet" role="dialog" aria-modal="true" aria-labelledby={id} onClick={(e) => e.stopPropagation()}>
        <span className="sheet-handle" aria-hidden="true" />
        <div className="section-head">
          <h2 id={id}>{title}</h2>
          {headerRight ?? <button type="button" className="btn btn-outline" onClick={onClose}>Close</button>}
        </div>
        {children}
      </div>
    </div>
  );
}
