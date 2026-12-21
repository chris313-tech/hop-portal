import { useEffect, useState } from "react";
import { api } from "../../api/client";
import type { Announcement, Photo, Video } from "../../api/types";

export interface MySundays { attended: number; total: number; weeks: { date: string; present: boolean }[] }

/** The member's last 8 Sundays (newest first from the server). Null while loading or offline. */
export function useMySundays() {
  const [data, setData] = useState<MySundays | null>(null);
  useEffect(() => {
    api<MySundays>("/checkins/me").then((d) => { if (d && Array.isArray(d.weeks)) setData(d); }).catch(() => {});
  }, []);
  return data;
}

/** Sundays in a row the member came, counting back from the most recent. */
export function streak(d: MySundays) {
  let n = 0;
  for (const w of d.weeks) { if (!w.present) break; n += 1; }
  return n;
}

export function greeting(now = new Date()) {
  const h = now.getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

/** Newest videos and photos for the Home page carousel. */
export function useLatest() {
  const [videos, setVideos] = useState<Video[]>([]);
  const [photos, setPhotos] = useState<Photo[]>([]);
  useEffect(() => {
    api<Video[]>("/videos").then((v) => Array.isArray(v) && setVideos(v.slice(0, 3))).catch(() => {});
    api<Photo[]>("/photos").then((p) => Array.isArray(p) && setPhotos(p.slice(0, 4))).catch(() => {});
  }, []);
  return { videos, photos };
}

/** The newest voice message from church, for the Home page. Null if there is none. */
export function useLatestVoice() {
  const [voice, setVoice] = useState<Announcement | null>(null);
  useEffect(() => {
    api<Announcement[]>("/announcements")
      .then((list) => Array.isArray(list) && setVoice(list.find((a) => a.audio_url) ?? null)).catch(() => {});
  }, []);
  return voice;
}
