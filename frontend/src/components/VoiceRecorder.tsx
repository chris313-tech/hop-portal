import { useEffect, useRef, useState } from "react";
import { MicIcon, StopIcon } from "./Icons";
import { VoicePlayer } from "./VoicePlayer";

/** Recording types to try, best first. iPhones record mp4; most Android phones record webm.
 *  mp4 is tried first because every phone can play it back. */
const TYPES = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"];

function pickType(): string | undefined {
  const R = (globalThis as { MediaRecorder?: { isTypeSupported?: (t: string) => boolean } }).MediaRecorder;
  return TYPES.find((t) => R?.isTypeSupported?.(t));
}

function ending(type: string) {
  return type.includes("mp4") ? "m4a" : type.includes("webm") ? "webm" : type.includes("mpeg") ? "mp3" : "audio";
}

/** Record a voice message with the phone or computer microphone, listen back, then hand the file over. */
export function VoiceRecorder({ onChange }: { onChange: (file: File | null) => void }) {
  const [state, setState] = useState<"idle" | "recording" | "done">("idle");
  const [seconds, setSeconds] = useState(0);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState("");
  const recorder = useRef<MediaRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearInterval(timer.current);
    if (recorder.current && state === "recording") recorder.current.stop();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const canRecord = typeof globalThis.MediaRecorder !== "undefined" && !!navigator.mediaDevices?.getUserMedia;

  async function start() {
    setError("");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setError("The microphone is blocked. Allow the microphone for this site, then try again.");
      return;
    }
    const type = pickType();
    const rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
    const parts: Blob[] = [];
    rec.ondataavailable = (e) => { if (e.data.size > 0) parts.push(e.data); };
    rec.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      if (timer.current) clearInterval(timer.current);
      const mime = (rec.mimeType || type || "audio/webm").split(";")[0]!;
      const blob = new Blob(parts, { type: mime });
      const file = new File([blob], `voice-message.${ending(mime)}`, { type: mime });
      setPreview(URL.createObjectURL(blob));
      setState("done");
      onChange(file);
    };
    recorder.current = rec;
    rec.start();
    setSeconds(0);
    timer.current = setInterval(() => setSeconds((s) => s + 1), 1000);
    setState("recording");
  }

  function stop() {
    recorder.current?.stop();
  }

  function again() {
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
    setState("idle");
    onChange(null);
  }

  if (!canRecord) {
    return <p className="muted">This browser cannot record. Choose a sound file below instead.</p>;
  }
  return (
    <div className="recorder">
      {state === "idle" && (
        <button type="button" className="rec-btn" onClick={start}>
          <MicIcon size={26} /> Start recording
        </button>
      )}
      {state === "recording" && (
        <>
          <button type="button" className="rec-btn recording" onClick={stop}>
            <StopIcon size={24} /> Stop recording
          </button>
          <span className="rec-live" role="status"><span className="rec-dot" aria-hidden="true" /> Recording… {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</span>
        </>
      )}
      {state === "done" && preview && (
        <>
          <VoicePlayer src={preview} title="your recording" local />
          <button type="button" className="btn btn-outline" onClick={again}>Record again</button>
        </>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}
