import { Link, useNavigate } from "react-router-dom";

export function LoginPage() {
  const navigate = useNavigate();
  return (
    <div className="auth-page">
      <div className="auth-brand">
        <div className="brand-mark" style={{ width: 40, height: 40, fontSize: "0.85rem", marginBottom: 24 }}>AC</div>
        <h1>AtlasCall</h1>
        <p>Professional outbound call-center platform. Campaigns, compliance, agent desk, and supervisor tools — built for European sales teams.</p>
        <ul style={{ marginTop: 24, color: "var(--ds-text-muted)", fontSize: "0.875rem", lineHeight: 2, paddingLeft: 18 }}>
          <li>France-first compliance engine</li>
          <li>Multi-language: EN · FR · SQ</li>
          <li>Mock telephony until carrier connected</li>
        </ul>
      </div>
      <div className="auth-form-wrap">
        <form className="auth-form" onSubmit={(e) => { e.preventDefault(); navigate("/"); }}>
          <h2>Sign in</h2>
          <p className="sub">Design prototype — use demo entry below</p>
          <div className="form-row"><label>Work email</label><input className="input" type="email" placeholder="you@company.com" /></div>
          <div className="form-row"><label>Password</label><input className="input" type="password" placeholder="••••••••" /></div>
          <button type="submit" className="btn btn-primary" style={{ width: "100%", marginBottom: 10 }}>Sign in</button>
          <button type="button" className="btn btn-secondary" style={{ width: "100%" }} onClick={() => navigate("/")}>Enter demo workspace</button>
          <p style={{ marginTop: 16, fontSize: "0.75rem", color: "var(--ds-text-faint)" }}>
            <Link to="/login/pending">Preview pending approval state</Link>
          </p>
        </form>
      </div>
    </div>
  );
}

export function PendingApprovalPage() {
  return (
    <div className="auth-page">
      <div className="auth-brand"><h1>Registration pending</h1><p>Your organization signup is awaiting platform admin approval.</p></div>
      <div className="auth-form-wrap">
        <div className="auth-form">
          <h2>Account pending</h2>
          <p className="sub">You will receive email when an administrator approves your registration.</p>
          <div className="card card-pad" style={{ marginBottom: 16 }}>
            <div style={{ fontSize: "0.8125rem", color: "var(--ds-text-muted)" }}>Alpine Call Center · Growth plan · Submitted Aug 29</div>
          </div>
          <Link to="/login" className="btn btn-secondary" style={{ display: "block", textAlign: "center" }}>Back to sign in</Link>
        </div>
      </div>
    </div>
  );
}
