import React, { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { registerWithEmail } from "../services/firebase";

export default function Register({ onLogin }) {
  const navigate = useNavigate();
  const [data, setData] = useState({ name: "", email: "", password: "", confirm: "" });
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    if (data.password.length < 8) return setError("Use at least 8 characters for your password.");
    if (data.password !== data.confirm) return setError("Passwords do not match.");
    try {
      onLogin(await registerWithEmail(data.name, data.email, data.password));
      navigate("/dashboard");
    } catch (err) {
      setError(err.message);
    }
  };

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
        <h1>Begin your story.</h1>
        <p>Create your account and start exploring.</p>
        <form className="auth-form" onSubmit={submit}>
          <label>
            Full name
            <input
              required
              placeholder="Alex Morgan"
              onChange={(e) => setData({ ...data, name: e.target.value })}
            />
          </label>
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
              minLength="8"
              type="password"
              placeholder="8+ characters"
              onChange={(e) => setData({ ...data, password: e.target.value })}
            />
          </label>
          <label>
            Confirm password
            <input
              required
              type="password"
              placeholder="Repeat your password"
              onChange={(e) => setData({ ...data, confirm: e.target.value })}
            />
          </label>
          {error && <p className="error">{error}</p>}
          <button className="button">
            Create account <ArrowRight size={17} />
          </button>
        </form>
        <p className="auth-switch">
          Already a member? <NavLink to="/login">Log in</NavLink>
        </p>
      </section>
    </main>
  );
}
