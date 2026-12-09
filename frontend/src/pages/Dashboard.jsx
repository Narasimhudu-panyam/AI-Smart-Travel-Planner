import React, { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import { ArrowRight, CalendarDays, Heart, History, Plane, Plus, Sparkles, UserRound, Wallet } from "lucide-react";
import { fetchTrips } from "../services/api";
import { formatCurrency } from "../services/travelOptions";

function Stat({ icon, label, value }) {
  return (
    <article className="stat-card">
      <span>{icon}</span>
      <p>{label}</p>
      <strong>{value}</strong>
    </article>
  );
}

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

function TripRow({ trip }) {
  return (
    <NavLink className="trip-row" to={`/trip/${trip.id}`}>
      <span className="trip-thumb">
        <Plane />
      </span>
      <div>
        <b>{trip.plan.destination}</b>
        <p>{trip.plan.summary}</p>
      </div>
      <ArrowRight size={17} />
    </NavLink>
  );
}

export default function Dashboard({ user }) {
  const [trips, setTrips] = useState([]);
  useEffect(() => {
    fetchTrips(user.uid).then(setTrips).catch(() => setTrips([]));
  }, [user.uid]);

  const total = trips.length;

  return (
    <main className="app-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">YOUR TRAVEL SPACE</p>
          <h1>Welcome back, {user.displayName?.split(" ")[0] || "Traveler"}.</h1>
          <p>Ready to turn your next daydream into a real journey?</p>
        </div>
        <NavLink className="button" to="/create-trip">
          <Plus size={18} /> Plan new trip
        </NavLink>
      </div>
      <div className="stats-cards">
        <Stat icon={<Plane />} label="Total trips" value={total} />
        <Stat icon={<CalendarDays />} label="Upcoming trips" value={total} />
        <Stat icon={<Heart />} label="Saved places" value="24" />
        <Stat
          icon={<Wallet />}
          label="Total budget"
          value={formatCurrency(trips.reduce((a, t) => a + (t.plan?.budget || 0), 0) || 2450)}
        />
      </div>
      <section className="dashboard-grid">
        <article className="dashboard-card">
          <div className="card-title">
            <h2>Recent trips</h2>
            <NavLink to="/history">View all</NavLink>
          </div>
          {trips.length ? trips.slice(0, 3).map((t) => <TripRow key={t.id} trip={t} />) : <EmptyTrips />}
        </article>
        <aside className="dashboard-card actions">
          <h2>Quick actions</h2>
          <NavLink to="/create-trip">
            <Sparkles />
            Generate an itinerary <ArrowRight size={16} />
          </NavLink>
          <NavLink to="/history">
            <History />
            Trip history <ArrowRight size={16} />
          </NavLink>
          <NavLink to="/profile">
            <UserRound />
            Profile &amp; settings <ArrowRight size={16} />
          </NavLink>
        </aside>
      </section>
    </main>
  );
}
