import React, { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import { ArrowRight, Plane, Plus } from "lucide-react";
import { fetchTrips } from "../services/api";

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

export default function History({ user }) {
  const [trips, setTrips] = useState([]);
  useEffect(() => {
    fetchTrips(user.uid).then(setTrips).catch(() => setTrips([]));
  }, [user.uid]);

  return (
    <main className="app-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">YOUR MEMORIES</p>
          <h1>Trip history.</h1>
          <p>All the journeys you’ve planned, in one place.</p>
        </div>
        <NavLink className="button" to="/create-trip">
          <Plus size={18} /> Plan a trip
        </NavLink>
      </div>
      <section className="history-page">
        {trips.length ? trips.map((t) => <TripRow key={t.id} trip={t} />) : <EmptyTrips />}
      </section>
    </main>
  );
}
