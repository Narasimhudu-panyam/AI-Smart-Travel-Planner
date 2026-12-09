import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Check, Loader2, Sparkles } from "lucide-react";
import PopularPlaces from "../components/PopularPlaces";
import { generateTrip } from "../services/api";
import { interestOptions, styleOptions } from "../services/travelOptions";

const today = new Date().toISOString().slice(0, 10);
const initialForm = {
  destination: "Goa, India",
  start_date: today,
  end_date: today,
  budget: 750,
  currency: "INR",
  travelers: 2,
  interests: ["Food", "Beaches", "Photography"],
  travel_style: "balanced",
  notes: "",
  selected_attractions: [],
};

export default function CreateTrip({ user }) {
  const navigate = useNavigate();
  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const days = useMemo(
    () => Math.max(1, Math.round((new Date(form.end_date) - new Date(form.start_date)) / 86400000) + 1),
    [form],
  );

  const update = (key, value) =>
    setForm((f) => ({ ...f, [key]: ["budget", "travelers"].includes(key) ? Number(value) : value }));

  const toggle = (i) =>
    setForm((f) => ({
      ...f,
      interests: f.interests.includes(i) ? f.interests.filter((x) => x !== i) : [...f.interests, i],
    }));

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const plan = await generateTrip({ ...form, user_id: user.uid });
      const cached = JSON.parse(localStorage.getItem("latest-plan") || "{}");
      localStorage.setItem("latest-plan", JSON.stringify(plan));
      navigate(`/trip/${plan.id || cached.id || "latest"}`, { state: { plan } });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="app-page">
      <div className="page-heading compact-page">
        <div>
          <p className="eyebrow">BUILD YOUR ESCAPE</p>
          <h1>Plan a new trip.</h1>
          <p>Tell us the essentials. We’ll handle the delightful details.</p>
        </div>
      </div>
      <form className="trip-builder" onSubmit={submit}>
        <section className="form-card">
          <label>
            Where would you like to go?
            <input value={form.destination} onChange={(e) => update("destination", e.target.value)} />
          </label>
          <div className="form-grid">
            <label>
              Departure
              <input type="date" value={form.start_date} onChange={(e) => update("start_date", e.target.value)} />
            </label>
            <label>
              Return
              <input type="date" value={form.end_date} onChange={(e) => update("end_date", e.target.value)} />
            </label>
          </div>
          <div className="form-grid">
            <label>
              Budget
              <input min="1" type="number" value={form.budget} onChange={(e) => update("budget", e.target.value)} />
            </label>
            <label>
              Travelers
              <input min="1" type="number" value={form.travelers} onChange={(e) => update("travelers", e.target.value)} />
            </label>
          </div>
          <label>Travel style</label>
          <div className="choice-row">
            {styleOptions.map((s) => (
              <button
                type="button"
                key={s.value}
                className={form.travel_style === s.value ? "selected" : ""}
                onClick={() => update("travel_style", s.value)}
              >
                {s.label}
              </button>
            ))}
          </div>
          <label>What are you into?</label>
          <div className="choice-row">
            {interestOptions.map((i) => (
              <button
                type="button"
                key={i}
                className={form.interests.includes(i) ? "selected" : ""}
                onClick={() => toggle(i)}
              >
                {form.interests.includes(i) && <Check size={14} />} {i}
              </button>
            ))}
          </div>
          <PopularPlaces
            destination={form.destination}
            selected={form.selected_attractions}
            onChange={(v) => update("selected_attractions", v)}
          />
          {error && <p className="error">{error}</p>}
          <button className="button generate" disabled={loading}>
            {loading ? <Loader2 className="spin" /> : <Sparkles />}
            {loading ? "Creating your itinerary..." : `Generate ${days}-day AI itinerary`}
            <ArrowRight size={17} />
          </button>
        </section>
        <aside className="builder-aside">
          <span>✦</span>
          <h2>
            The world is
            <br />
            waiting for you.
          </h2>
          <p>Every itinerary is built around your style, interests, and pace.</p>
          <div>
            <b>{days} days</b>
            <b>{form.travelers} travelers</b>
            <b>{form.travel_style}</b>
          </div>
        </aside>
      </form>
    </main>
  );
}
