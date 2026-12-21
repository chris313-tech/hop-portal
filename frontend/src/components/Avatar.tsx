import { useState } from "react";
import { assetUrl } from "../api/client";

/** Round profile picture; shows the person's initials when there is no picture or it cannot load. */
export function Avatar({ name, photoUrl, size = 44 }: { name: string; photoUrl: string | null; size?: number }) {
  const [broken, setBroken] = useState(false);
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
  const src = assetUrl(photoUrl);
  return src && !broken ? (
    <img className="avatar" src={src} alt={name} style={{ width: size, height: size }} onError={() => setBroken(true)} />
  ) : (
    <span className="avatar avatar-initials" role="img" aria-label={name} style={{ width: size, height: size, fontSize: size * 0.38 }}>
      {initials}
    </span>
  );
}
