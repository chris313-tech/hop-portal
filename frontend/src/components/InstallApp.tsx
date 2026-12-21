import { useEffect, useState } from "react";
import { PhoneIcon } from "./Icons";
import { Sheet } from "./Sheet";

interface InstallEvent extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }

function isStandalone() {
  return window.matchMedia?.("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
}
function isIos() {
  return /iPhone|iPad|iPod/i.test(navigator.userAgent);
}

/** "Add to my phone" button: Android/Chrome shows the install box; iPhone shows the Share → Add to Home Screen steps. */
export function InstallApp({ className = "btn btn-outline btn-big" }: { className?: string }) {
  const [deferred, setDeferred] = useState<InstallEvent | null>(null);
  const [help, setHelp] = useState(false);
  const [installed, setInstalled] = useState(isStandalone);

  useEffect(() => {
    const onPrompt = (e: Event) => { e.preventDefault(); setDeferred(e as InstallEvent); };
    const onInstalled = () => { setInstalled(true); setDeferred(null); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("appinstalled", onInstalled); };
  }, []);

  if (installed || (!deferred && !isIos())) return null;

  async function add() {
    if (deferred) {
      await deferred.prompt();
      const choice = await deferred.userChoice.catch(() => null);
      if (choice?.outcome === "accepted") setInstalled(true);
      setDeferred(null);
    } else {
      setHelp(true);
    }
  }

  return (
    <>
      <button type="button" className={className} onClick={add}><PhoneIcon size={22} /> Add to my phone</button>
      {help && (
        <Sheet title="Add to your home screen" onClose={() => setHelp(false)}>
          <ol className="install-steps">
            <li>Open this page in <strong>Safari</strong>.</li>
            <li>Tap <strong>•••</strong> at the bottom, then <strong>Share</strong>. (Older iPhones: tap the Share button <span aria-hidden="true">⬆️</span>.)</li>
            <li>Scroll down and tap <strong>Add to Home Screen</strong>. Keep <strong>Open as Web App</strong> switched on.</li>
            <li>Tap <strong>Add</strong>. The HOP Church icon is now on your phone.</li>
          </ol>
          <img src="/apple-touch-icon.png" alt="" width={72} height={72} style={{ alignSelf: "center", borderRadius: 18 }} />
        </Sheet>
      )}
    </>
  );
}
