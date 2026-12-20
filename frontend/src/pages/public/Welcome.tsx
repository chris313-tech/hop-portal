import { Link } from "react-router";

/** First page anyone sees. */
export function Welcome() {
  return (
    <div className="public welcome">
      <div className="welcome-hero">
        <img className="photo" src="/welcome.jpg" alt="Members of House of Power Ministry International celebrating in the church auditorium" />
        <img className="logo-circle" src="/logo.jpg" alt="House of Power Ministry International logo" width={80} height={80} />
      </div>
      <div className="welcome-body">
        <span className="pill">WELCOME HOME</span>
        <h1>Welcome to House of Power Ministry International</h1>
        <p>Heaven Oo!!! Ɛho ɛna Yɛpɛ</p>
        <Link className="btn btn-yellow btn-big" to="/signup">Create an account</Link>
        <Link className="btn btn-ghost-light btn-big" to="/signin">I already have an account</Link>
      </div>
    </div>
  );
}
