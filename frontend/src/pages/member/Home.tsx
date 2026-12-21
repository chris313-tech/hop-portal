import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { api, ApiError, assetUrl } from "../../api/client";
import { useAuth } from "../../auth/AuthContext";
import { toast } from "../../components/Toast";
import { greeting, useLatest, useLatestVoice, useMySundays } from "./churchData";
import { VoicePlayer } from "../../components/VoicePlayer";
import type { ChurchSettings } from "../../api/types";
import { MemberLayout } from "../../components/MemberLayout";
import { AgainIcon, AlertIcon, ChurchIcon, HandIcon, PictureIcon, PinIcon, PlayIcon, SpeakerIcon, TickIcon } from "../../components/Icons";
import { GeoError, getPosition } from "../../lib/geolocation";
import { speak } from "../../lib/speak";

type State =
  | "idle" | "checking" | "present" | "too_far" | "closed" | "poor_accuracy" | "not_configured" | "location_off" | "error";

/** Home: one very large PRESENT button. Results shown by colour, picture and a few words. */
export function Home() {
  const { user } = useAuth();
  const sundays = useMySundays();
  const { videos, photos } = useLatest();
  const voice = useLatestVoice();
  const [state, setState] = useState<State>("idle");
  const [hours, setHours] = useState({ start: "08:00", end: "13:00" });

  useEffect(() => {
    api<ChurchSettings>("/settings").then((s) => setHours({ start: s.start_time, end: s.end_time })).catch(() => {});
  }, []);

  async function press() {
    setState("checking");
    try {
      const pos = await getPosition();
      await api("/checkins", { method: "POST", body: pos });
      setState("present");
      toast("You are marked present. God bless you!");
    } catch (e) {
      if (e instanceof GeoError) { setState("location_off"); return; }
      if (e instanceof ApiError && e.status === 422 && e.detail && typeof e.detail === "object" && "code" in e.detail) {
        const code = (e.detail as { code: string }).code;
        setState(code === "not_sunday" || code === "outside_hours" ? "closed" : (code as State));
        return;
      }
      setState("error");
    }
  }

  const views: Record<State, { circle: ReactNode; cls: string; text: string }> = {
    idle: { cls: "state-idle", circle: <><HandIcon size={72} width={1.8} /><span className="word">PRESENT</span></>,
      text: "Press the big yellow button when you are in church." },
    checking: { cls: "state-busy", circle: <><PinIcon size={56} /><span className="word" style={{ fontSize: 22 }}>Checking…</span></>,
      text: "Please wait." },
    present: { cls: "state-ok", circle: <><TickIcon size={80} width={3} /><span className="word" style={{ maxWidth: 190 }}>YOU ARE PRESENT</span></>,
      text: "Thank you! God bless you." },
    too_far: { cls: "state-warn", circle: <><span><ChurchIcon size={60} /><PinIcon size={38} /></span><span className="word" style={{ fontSize: 24 }}>GO TO CHURCH FIRST</span></>,
      text: "You are not at church. Come to church, then press Present again." },
    closed: { cls: "state-warn", circle: <><ChurchIcon size={64} /><span className="word" style={{ fontSize: 24 }}>NOT OPEN NOW</span></>,
      text: `You can press Present on Sunday between ${hours.start} and ${hours.end}.` },
    poor_accuracy: { cls: "state-warn", circle: <><PinIcon size={64} /><span className="word" style={{ fontSize: 24 }}>MOVE OUTSIDE</span></>,
      text: "Your location is not clear. Step outside or near a door, then try again." },
    location_off: { cls: "state-warn", circle: <><PinIcon size={64} /><span className="word" style={{ fontSize: 22 }}>TURN ON LOCATION</span></>,
      text: "Allow location for this site, then try again." },
    not_configured: { cls: "state-warn", circle: <><AlertIcon size={64} /><span className="word" style={{ fontSize: 24 }}>NOT READY</span></>,
      text: "The church location has not been set yet. Please tell an elder." },
    error: { cls: "state-warn", circle: <><AlertIcon size={64} /><span className="word" style={{ fontSize: 24 }}>TRY AGAIN</span></>,
      text: "Something went wrong. Check your internet, then try again." },
  };
  const v = views[state];
  const retry = !["idle", "checking", "present"].includes(state);

  return (
    <MemberLayout>
      <section className="hero">
        <p className="hero-greet">{greeting()}, {user?.full_name.split(" ")[0]}</p>
        <h1 className="hero-title">Welcome to church</h1>
      </section>
      <div className="present-area hero-card">
        {state === "idle" ? (
          <button type="button" className={`big-circle ${v.cls}`} onClick={press} aria-describedby="state-text">{v.circle}</button>
        ) : (
          <div className={`big-circle ${v.cls}`} role="status">{v.circle}</div>
        )}
        <p id="state-text" className="state-text">{v.text}</p>
        {retry && (
          <button type="button" className="btn btn-outline btn-big" style={{ maxWidth: 280 }} onClick={() => setState("idle")}>
            <AgainIcon size={22} /> Try again
          </button>
        )}
        <button type="button" className="listen-btn" onClick={() => speak(v.text)}>
          <SpeakerIcon size={22} /> Listen
        </button>
      </div>

      {voice?.audio_url && (
        <section className="card pad voice-card" aria-label="Voice message from church">
          <div className="voice-card-head">
            <SpeakerIcon size={22} />
            <div>
              <strong>{voice.title}</strong>
              <span className="muted">{voice.author}</span>
            </div>
          </div>
          <VoicePlayer src={voice.audio_url} title={voice.title} />
        </section>
      )}

      {sundays && (
        <div className="card pad progress-card">
          <div className="progress-head">
            <strong>Your Sundays</strong>
            <span className="muted">{sundays.attended} of last {sundays.total}</span>
          </div>
          <div className="progress" role="progressbar" aria-label="Sundays you came"
            aria-valuenow={sundays.attended} aria-valuemin={0} aria-valuemax={sundays.total}>
            <span style={{ width: `${(sundays.attended / Math.max(1, sundays.total)) * 100}%` }} />
          </div>
          <Link to="/sundays" className="muted" style={{ fontWeight: 700 }}>See my Sundays</Link>
        </div>
      )}

      {(videos.length > 0 || photos.length > 0) && (
        <section aria-label="Latest from church" className="latest">
          <h2>Latest from church</h2>
          <div className="carousel">
            {videos.map((v) => (
              <Link key={`v${v.id}`} to="/videos" className="slide">
                <img src={v.thumbnail_url} alt="" loading="lazy" />
                <span className="slide-badge"><PlayIcon size={16} /> Service</span>
                <strong>{v.title}</strong>
              </Link>
            ))}
            {photos.map((p) => (
              <Link key={`p${p.id}`} to="/photos" className="slide">
                <img src={assetUrl(p.url) ?? ""} alt="" loading="lazy" />
                <span className="slide-badge"><PictureIcon size={16} /> Picture</span>
                <strong>{p.caption || "Church picture"}</strong>
              </Link>
            ))}
          </div>
        </section>
      )}
    </MemberLayout>
  );
}
