import React from "react";
import { NavLink } from "react-router-dom";
import { ArrowRight, CalendarDays, ChevronDown, Map, Plane, Sparkles, Wallet } from "lucide-react";

function Feature({ icon, title, text }) {
  return (
    <article className="feature">
      <span className="feature-icon">{icon}</span>
      <h3>{title}</h3>
      <p>{text}</p>
      <a href="#how">
        Learn more <ArrowRight size={15} />
      </a>
    </article>
  );
}

export default function Home({ user }) {
  return (
    <main>
      <section className="hero">
        <div className="hero-content">
          <p className="eyebrow">YOUR JOURNEY, INTELLIGENTLY PLANNED</p>
          <h1>
            Travel more. <em>Plan less.</em>
          </h1>
          <p className="hero-copy">
            AI-crafted itineraries, perfectly balanced budgets, and every remarkable moment in one
            beautiful place.
          </p>
          <div className="hero-actions">
            <NavLink className="button" to={user ? "/create-trip" : "/register"}>
              Plan your trip <ArrowRight size={18} />
            </NavLink>
            <a className="text-link" href="#how">
              See how it works
            </a>
          </div>
          <div className="hero-proof">
            <div className="avatars">
              <i>J</i>
              <i>M</i>
              <i>A</i>
              <i>S</i>
            </div>
            <span>Loved by 12,000+ happy travelers</span>
          </div>
        </div>
        <div className="hero-card">
          <div className="trip-chip">
            <span>✦</span> Your next escape
          </div>
          <div className="hero-destination">
            <p>EXPLORE</p>
            <h2>Amalfi Coast</h2>
            <span>Italy · 7 days · From $1,850</span>
          </div>
          <div className="mini-plan">
            <div>
              <CalendarDays size={18} />
              <span>
                <b>Day 03</b> · Ravello &amp; Positano
              </span>
            </div>
            <div className="mini-dots">
              <b />
              <b />
              <b />
            </div>
          </div>
        </div>
      </section>

      <section className="logos">
        <span>Trusted by travelers from</span>
        <b>NomadList</b>
        <b>✦ WANDER</b>
        <b>roam</b>
        <b>Voyage</b>
      </section>

      <section id="features" className="section">
        <p className="eyebrow">SMARTER TRAVEL STARTS HERE</p>
        <h2>
          Everything you need,
          <br />
          <em>nothing you don’t.</em>
        </h2>
        <div className="feature-grid">
          <Feature
            icon={<Sparkles />}
            title="AI-powered itineraries"
            text="Thoughtful, personalized days built around the way you love to travel."
          />
          <Feature
            icon={<Wallet />}
            title="Budgets that work"
            text="See exactly where your money goes before you book a thing."
          />
          <Feature
            icon={<Map />}
            title="All in one place"
            text="Maps, plans, bookings, and notes — beautifully organized."
          />
        </div>
      </section>

      <section id="how" className="how section">
        <div>
          <p className="eyebrow">SIMPLE BY DESIGN</p>
          <h2>
            From daydream
            <br />
            to departure.
          </h2>
        </div>
        <ol>
          <li>
            <b>01</b>
            <div>
              <h3>Tell us where</h3>
              <p>Share your destination, dates, and what lights you up.</p>
            </div>
          </li>
          <li>
            <b>02</b>
            <div>
              <h3>Let AI work its magic</h3>
              <p>Get a personalized itinerary in seconds, not hours.</p>
            </div>
          </li>
          <li>
            <b>03</b>
            <div>
              <h3>Make it yours</h3>
              <p>Tweak, save, and head out with confidence.</p>
            </div>
          </li>
        </ol>
      </section>

      <section className="destinations section">
        <p className="eyebrow">GET INSPIRED</p>
        <h2>Where will you go next?</h2>
        <div className="destination-grid">
          {[
            ["Kyoto", "Japan", "kyoto"],
            ["Santorini", "Greece", "santorini"],
            ["Bali", "Indonesia", "bali"],
            ["Lisbon", "Portugal", "lisbon"],
          ].map(([name, country, cls]) => (
            <NavLink
              key={name}
              to={user ? "/create-trip" : "/register"}
              className={`destination ${cls}`}
            >
              <span>{country}</span>
              <h3>{name}</h3>
              <ArrowRight size={18} />
            </NavLink>
          ))}
        </div>
      </section>

      <section className="quote section">
        <p>“Finally, a travel planner that feels like it gets me.”</p>
        <span>— Maya R., frequent wanderer</span>
      </section>

      <section id="about" className="faq section">
        <p className="eyebrow">GOOD TO KNOW</p>
        <h2>Questions, answered.</h2>
        {[
          "Is TravelFlow free to use?",
          "How does the AI create my itinerary?",
          "Can I edit my itinerary after it’s created?",
        ].map((q) => (
          <details key={q}>
            <summary>
              {q}
              <ChevronDown size={18} />
            </summary>
            <p>
              Absolutely. Start planning for free, then personalize every detail to make each journey
              truly yours.
            </p>
          </details>
        ))}
      </section>

      <footer id="contact">
        <div className="logo">
          <span>
            <Plane size={18} />
          </span>
          TravelFlow
        </div>
        <p>Plan less. Experience more.</p>
        <span>© 2026 TravelFlow. Made for the curious.</span>
      </footer>
    </main>
  );
}
