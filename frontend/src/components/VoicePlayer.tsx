import { useEffect, useRef, useState } from "react";
import { assetUrl } from "../api/client";
import { PauseIcon, TriangleIcon } from "./Icons";

function clock(s: number) {
  if (!Number.isFinite(s) || s < 0) return "0:00";
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
}

/** One big round Play button with a bar showing how far the message has played.
 *  Made for members who cannot read: press the button, hear the message. */
export function VoicePlayer({ src, title, local = false }: { src: string; title: string; local?: boolean }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0);
  const [len, setLen] = useState(0);
  const url = local ? src : assetUrl(src) ?? "";

  useEffect(() => () => audio.current?.pause(), []);

  function toggle() {
    const a = audio.current;
    if (!a) return;
    if (playing) { a.pause(); setPlaying(false); }
    else { setPlaying(true); void a.play()?.catch?.(() => setPlaying(false)); }
  }

  const pct = len > 0 ? Math.min(100, (pos / len) * 100) : 0;
  return (
    <div className="voice">
      <button type="button" className={playing ? "voice-btn playing" : "voice-btn"} onClick={toggle}
        aria-label={`${playing ? "Pause" : "Play"} ${title}`}>
        {playing ? <PauseIcon size={30} width={3} /> : <TriangleIcon size={30} width={2.5} />}
      </button>
      <div className="voice-track">
        <div className="voice-bar"><span style={{ width: `${pct}%` }} /></div>
        <span className="voice-time">{clock(pos)}{len > 0 ? ` / ${clock(len)}` : ""}</span>
      </div>
      <audio ref={audio} src={url} preload="metadata"
        onLoadedMetadata={(e) => setLen(e.currentTarget.duration)}
        onDurationChange={(e) => setLen(e.currentTarget.duration)}
        onTimeUpdate={(e) => setPos(e.currentTarget.currentTime)}
        onEnded={() => { setPlaying(false); setPos(0); }} />
    </div>
  );
}
