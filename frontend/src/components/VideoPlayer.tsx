import { useEffect, useRef, useState } from "react";

/* Minimal typing for the YouTube IFrame API. */
interface YTPlayer { destroy(): void }
interface YTNamespace {
  Player: new (el: HTMLElement, opts: {
    videoId: string; host?: string; width?: string; height?: string;
    playerVars?: Record<string, number>;
    events?: { onReady?(): void; onError?(e: { data: number }): void };
  }) => YTPlayer;
}
declare global {
  interface Window { YT?: YTNamespace; onYouTubeIframeAPIReady?: () => void }
}

const READY_TIMEOUT_MS = 8000;
/** Player error codes meaning "cannot play here": bad id, HTML5 error, not found, embedding blocked. */
const CANNOT_EMBED = new Set([2, 5, 100, 101, 150, 153]);

let apiPromise: Promise<YTNamespace> | null = null;
function loadYouTubeApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!apiPromise) {
    apiPromise = new Promise((resolve, reject) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { prev?.(); resolve(window.YT!); };
      const s = document.createElement("script");
      s.src = "https://www.youtube.com/iframe_api";
      s.onerror = () => { apiPromise = null; reject(new Error("youtube api failed")); };
      document.head.appendChild(s);
    });
  }
  return apiPromise;
}

export function youtubeUrl(id: string) {
  return `https://www.youtube.com/watch?v=${id}`;
}

/**
 * Video card: thumbnail with a play button. Tapping play tries to play inside the app;
 * if YouTube refuses (or the player does not start in 8 s) it opens the video on YouTube.
 */
export function VideoPlayer({ youtubeId, title, thumbnail }: { youtubeId: string; title: string; thumbnail: string }) {
  const [playing, setPlaying] = useState(false);
  const [fellBack, setFellBack] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!playing) return;
    let player: YTPlayer | null = null;
    let ready = false;
    let done = false;
    const fallback = (force = false) => {
      if (done || (ready && !force)) return;
      done = true;
      setFellBack(true);
      window.open(youtubeUrl(youtubeId), "_blank", "noopener");
    };
    const timer = setTimeout(() => fallback(), READY_TIMEOUT_MS);
    loadYouTubeApi()
      .then((YT) => {
        if (done || !box.current) return;
        const el = document.createElement("div");
        box.current.replaceChildren(el);
        player = new YT.Player(el, {
          videoId: youtubeId, host: "https://www.youtube-nocookie.com", width: "100%", height: "100%",
          playerVars: { autoplay: 1, rel: 0, playsinline: 1, modestbranding: 1 },
          events: {
            onReady: () => { ready = true; clearTimeout(timer); },
            onError: (e) => { if (CANNOT_EMBED.has(e.data)) fallback(true); },
          },
        });
      })
      .catch(() => fallback());
    return () => { done = true; clearTimeout(timer); player?.destroy(); };
  }, [playing, youtubeId]);

  return (
    <div>
      {!playing ? (
        <button type="button" className="video-thumb" aria-label={`Play ${title}`} onClick={() => setPlaying(true)}>
          {thumbnail && <img src={thumbnail} alt="" />}
          <span className="play-dot" aria-hidden="true">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="#1B2A4A"><path d="M8 5v14l11-7z" /></svg>
          </span>
        </button>
      ) : fellBack ? (
        <div className="video-frame" style={{ display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", flexDirection: "column", gap: 12 }}>
          <strong>Opening on YouTube…</strong>
          <a className="btn btn-yellow" href={youtubeUrl(youtubeId)} target="_blank" rel="noopener">Open YouTube</a>
        </div>
      ) : (
        <div className="video-frame" ref={box} />
      )}
      <div className="video-meta">
        <a href={youtubeUrl(youtubeId)} target="_blank" rel="noopener" style={{ fontSize: 13, fontWeight: 700 }}>Watch on YouTube</a>
      </div>
    </div>
  );
}
