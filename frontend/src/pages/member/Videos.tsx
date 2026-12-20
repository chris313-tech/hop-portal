import { useEffect, useState } from "react";
import { api } from "../../api/client";
import type { Video } from "../../api/types";
import { MemberLayout } from "../../components/MemberLayout";
import { PlayIcon } from "../../components/Icons";
import { VideoPlayer } from "../../components/VideoPlayer";

export function serviceDate(d: string) {
  return new Date(d + "T00:00:00").toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short", year: "numeric" });
}

export function Videos() {
  const [videos, setVideos] = useState<Video[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api<Video[]>("/videos").then(setVideos).catch(() => setError("Could not load the videos. Check your internet."));
  }, []);
  return (
    <MemberLayout>
      <div className="page-head">
        <span className="page-icon"><PlayIcon size={26} /></span>
        <div><h1>Church services</h1><span className="muted">Press play to watch</span></div>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {videos === null && !error && <p className="muted">Loading…</p>}
      {videos?.length === 0 && <div className="card pad empty">No service videos yet.</div>}
      {videos?.map((v) => (
        <article key={v.id} className="card video-card">
          <VideoPlayer youtubeId={v.youtube_id} title={v.title} thumbnail={v.thumbnail_url} />
          <div className="video-meta" style={{ paddingTop: 0 }}>
            <strong>{v.title}</strong>
            <span className="muted">{serviceDate(v.service_date)}{v.preacher ? ` · ${v.preacher}` : ""}</span>
          </div>
        </article>
      ))}
    </MemberLayout>
  );
}
