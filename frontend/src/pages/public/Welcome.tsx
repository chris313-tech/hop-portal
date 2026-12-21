import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router";
import { homeFor, useAuth } from "../../auth/AuthContext";
import { InstallApp } from "../../components/InstallApp";
import { SPLASH_MS } from "../../lib/motion";

const SEEN = "hop_splash_seen";

/** Opening animation: logo glows in on navy with the motto, once per visit. */
function Splash({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, SPLASH_MS);
    return () => clearTimeout(t);
  }, [onDone]);
  return (
    <div className="splash" data-testid="splash" aria-hidden="true" onClick={onDone}>
      <div className="splash-glow" aria-hidden="true" />
      <img className="splash-logo" src="/logo.jpg" alt="" width={120} height={120} />
      <svg className="splash-arc" viewBox="0 0 240 60" aria-hidden="true"><path d="M10 50 Q120 -10 230 30" /></svg>
      <strong className="splash-name">House of Power</strong>
      <span className="splash-motto">Heaven Oo!!! Ɛho ɛna Yɛpɛ</span>
    </div>
  );
}

/** First page anyone sees. */
export function Welcome() {
  const { user, loading } = useAuth();
  const [splash, setSplash] = useState(() => sessionStorage.getItem(SEEN) !== "1");
  const done = () => { sessionStorage.setItem(SEEN, "1"); setSplash(false); };
  // Opened from the home-screen icon while still signed in: go straight to their page after the splash.
  if (!splash && !loading && user) return <Navigate to={homeFor(user.role)} replace />;
  return (
    <>
      {splash && <Splash onDone={done} />}
      <div className="public welcome">
        <div className="welcome-hero">
          <img className="photo" src="/welcome.jpg" alt="Members of House of Power Ministry International celebrating in the church auditorium" />
          <img className="logo-circle" src="/logo.jpg" alt="House of Power Ministry International logo" width={80} height={80} />
        </div>
        <div className="welcome-body rise">
          <span className="pill">WELCOME HOME</span>
          <h1>Welcome to House of Power Ministry International</h1>
          <p>Heaven Oo!!! Ɛho ɛna Yɛpɛ</p>
          <Link className="btn btn-yellow btn-big" to="/signup">Create an account</Link>
          <Link className="btn btn-ghost-light btn-big" to="/signin">I already have an account</Link>
          <InstallApp className="btn btn-ghost-light btn-big" />
        </div>
      </div>
    </>
  );
}
