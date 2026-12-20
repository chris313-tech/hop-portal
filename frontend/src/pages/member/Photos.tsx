import { useEffect, useState } from "react";
import { api, assetUrl } from "../../api/client";
import type { Photo } from "../../api/types";
import { MemberLayout } from "../../components/MemberLayout";
import { PictureIcon } from "../../components/Icons";

function day(iso: string) {
  return new Date(iso + (iso.endsWith("Z") ? "" : "Z")).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

/** Church pictures in a grid; tap one to see it big. */
export function Photos() {
  const [photos, setPhotos] = useState<Photo[] | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<Photo | null>(null);
  useEffect(() => {
    api<Photo[]>("/photos").then(setPhotos).catch(() => setError("Could not load the pictures. Check your internet."));
  }, []);
  return (
    <MemberLayout>
      <div className="page-head">
        <span className="page-icon"><PictureIcon size={26} /></span>
        <div><h1>Church pictures</h1><span className="muted">Tap a picture to see it big</span></div>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {photos === null && !error && <p className="muted">Loading…</p>}
      {photos?.length === 0 && <div className="card pad empty">No pictures yet.</div>}
      <div className="photo-grid">
        {photos?.map((p) => (
          <button key={p.id} type="button" className="photo-tile" aria-label={`Open picture: ${p.caption || day(p.created_at)}`} onClick={() => setOpen(p)}>
            <img src={assetUrl(p.url) ?? ""} alt="" loading="lazy" />
            {p.caption && <span className="photo-cap">{p.caption}</span>}
          </button>
        ))}
      </div>
      {open && (
        <div className="modal-backdrop lightbox" onClick={() => setOpen(null)}>
          <div className="lightbox-box" role="dialog" aria-modal="true" aria-label={open.caption || "Picture"} onClick={(e) => e.stopPropagation()}>
            <img src={assetUrl(open.url) ?? ""} alt={open.caption || "Church picture"} />
            <div className="lightbox-foot">
              <div>
                {open.caption && <strong>{open.caption}</strong>}
                <span className="muted">{day(open.created_at)} · {open.posted_by}</span>
              </div>
              <button type="button" className="btn btn-yellow" onClick={() => setOpen(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </MemberLayout>
  );
}
