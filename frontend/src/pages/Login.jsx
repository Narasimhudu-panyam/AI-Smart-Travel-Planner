import React, { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { ArrowRight, Loader2 } from "lucide-react";
import { firebaseEnabled, loginWithEmail, loginWithGoogle } from "../services/firebase";

function AuthLayout({ title, subtitle, children }) {
  return (
    <main className="auth-page">
      <div className="auth-art">
        <p>TRAVELFLOW</p>
        <h1>
          Every journey begins
          <br />
          with a little <em>wonder.</em>
        </h1>
        <span>✦</span>
      </div>
      <section className="auth-card">
        <p className="eyebrow">WELCOME TO TRAVELFLOW</p>
        <h1>{title}</h1>
        <p>{subtitle}</p>
        {children}
      </section>
    </main>
  );
}

export default function Login({ onLogin }) {
  const navigate = useNavigate();
  const [data, setData] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      onLogin(await loginWithEmail(data.email, data.password));
      navigate("/dashboard");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const google = async () => {
    setError("");
    try {
      onLogin(await loginWithGoogle());
      navigate("/dashboard");
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <AuthLayout title="Welcome back." subtitle="Your next adventure is waiting.">
      <form className="auth-form" onSubmit={submit}>
        <label>
          Email address
          <input
            required
            type="email"
            placeholder="you@example.com"
            onChange={(e) => setData({ ...data, email: e.target.value })}
          />
        </label>
        <label>
          Password
          <input
            required
            type="password"
            placeholder="••••••••"
            onChange={(e) => setData({ ...data, password: e.target.value })}
          />
        </label>
        <div className="form-row">
          <label className="check">
            <input type="checkbox" />
            Remember me
          </label>
          <a href="#forgot">Forgot password?</a>
        </div>
        {error && <p className="error">{error}</p>}
        <button className="button" disabled={busy}>
          {busy && <Loader2 className="spin" />}
          Log in <ArrowRight size={17} />
        </button>
      </form>
      <div className="or">or continue with</div>
      <button className="google" type="button" onClick={google}>
        G <span>Google</span>
      </button>
      <p className="auth-switch">
        New here? <NavLink to="/register">Create an account</NavLink>
      </p>
      {!firebaseEnabled && (
        <p className="demo-note">Offline / No-API mode: register an account or click Google to sign in.</p>
      )}
    </AuthLayout>
  );
}
