import { useEffect, useState } from "react";
import { TickIcon } from "./Icons";
import { TOAST_MS } from "../lib/motion";

const EVENT = "hop-toast";

/** Show a small pill message at the bottom of the screen, e.g. toast("PIN changed"). */
export function toast(text: string) {
  window.dispatchEvent(new CustomEvent<string>(EVENT, { detail: text }));
}

/** Place once on a page layout; shows the latest toast for a few seconds. */
export function ToastHost() {
  const [msg, setMsg] = useState<{ text: string; key: number } | null>(null);
  useEffect(() => {
    const on = (e: Event) => setMsg({ text: (e as CustomEvent<string>).detail, key: Date.now() });
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), TOAST_MS);
    return () => clearTimeout(t);
  }, [msg]);
  if (!msg) return null;
  return (
    <div key={msg.key} className="toast" role="status" data-testid="toast">
      <TickIcon size={18} width={3} /> {msg.text}
    </div>
  );
}
