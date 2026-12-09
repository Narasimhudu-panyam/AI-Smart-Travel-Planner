import React, { useEffect, useState } from "react";
import { NavLink, useLocation, useParams } from "react-router-dom";
import { ArrowRight, CalendarDays, Check, CloudSun, Download, FileUp, Plane, Share2, Wallet } from "lucide-react";
import { fetchTrips, uploadDocument } from "../services/api";
import { formatCurrency } from "../services/travelOptions";

function EmptyTrips() {
  return (
    <div className="empty-trips">
      <Plane />
      <h3>Your adventure starts here.</h3>
      <p>Create your first AI itinerary and keep every detail in one place.</p>
      <NavLink className="text-link" to="/create-trip">
        Plan a trip <ArrowRight size={16} />
      </NavLink>
    </div>
  );
}

export default function TripDetails({ user }) {
  const { id } = useParams();
  const location = useLocation();
  const [plan, setPlan] = useState(location.state?.plan || null);
  const [upload, setUpload] = useState("");

  useEffect(() => {
    if (plan) return;
    fetchTrips(user.uid)
      .then((items) =>
        setPlan(items.find((x) => String(x.id) === id)?.plan || JSON.parse(localStorage.getItem("latest-plan") || "null")),
      )
      .catch(() => setPlan(JSON.parse(localStorage.getItem("latest-plan") || "null")));
  }, [id, user.uid, plan]);

  if (!plan) {
    return (
      <main className="app-page">
        <EmptyTrips />
      </main>
    );
  }

  const map = `https://maps.google.com/maps?q=${encodeURIComponent(plan.map_query || plan.destination)}&output=embed`;

  return (
    <main className="app-page">
      <div className="trip-summary">
        <div>
          <p className="eyebrow">YOUR AI-CRAFTED JOURNEY</p>
          <h1>{plan.destination}</h1>
          <p>{plan.summary}</p>
        </div>
        <div className="trip-actions">
          <button onClick={() => window.print()}>
            <Download size={17} /> Download PDF
          </button>
          <button>
            <Share2 size={17} /> Share
          </button>
        </div>
      </div>
      <div className="trip-meta">
        <span>
          <CalendarDays /> {plan.start_date || "Your dates"}
        </span>
        <span>
          <CloudSun /> {plan.weather?.temperature_c ? `${plan.weather.temperature_c}°C` : "Weather ready"}
        </span>
        <span>
          <Wallet /> {formatCurrency(plan.budget, plan.currency)}
        </span>
      </div>
      <div className="itinerary-layout">
        <section>
          <div className="map-box">
            <iframe title="Trip location" src={map} />
          </div>
          <h2>Day-by-day plan</h2>
          {plan.itinerary?.map((day) => (
            <article className="day-plan" key={day.day}>
              <div className="day-number">
                DAY {day.day}
                <span>{day.date}</span>
              </div>
              <div>
                {day.activities.map((a) => (
                  <div className="activity" key={a.time + a.place}>
                    <time>{a.time}</time>
                    <div>
                      <h3>{a.place}</h3>
                      <p>{a.description}</p>
                      <span>
                        {a.duration} {a.estimated_cost ? `· ${formatCurrency(a.estimated_cost, plan.currency)}` : ""}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </article>
          ))}
        </section>
        <aside className="details-side">
          <section>
            <h3>Budget overview</h3>
            {Object.entries(plan.budget_breakdown || {}).map(([k, v]) => (
              <p key={k}>
                <span>{k}</span>
                <b>{formatCurrency(v, plan.currency)}</b>
              </p>
            ))}
          </section>
          <section>
            <h3>Packing list</h3>
            {plan.packing_tips?.map((x) => (
              <p className="packing" key={x}>
                <Check size={15} />
                {x}
              </p>
            ))}
          </section>
          <section>
            <h3>Travel documents</h3>
            <label className="upload">
              <input
                type="file"
                onChange={async (e) => {
                  if (e.target.files?.[0]) setUpload((await uploadDocument(e.target.files[0])).url);
                }}
              />
              <FileUp /> Upload booking or ID
            </label>
            {upload && <a href={upload}>Document uploaded</a>}
          </section>
          <section>
            <h3>Local tips</h3>
            {plan.local_tips?.map((x) => (
              <p className="packing" key={x}>
                ✦ {x}
              </p>
            ))}
          </section>
        </aside>
      </div>
    </main>
  );
}
