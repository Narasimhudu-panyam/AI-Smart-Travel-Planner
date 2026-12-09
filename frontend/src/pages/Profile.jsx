import React from "react";
import { LogOut } from "lucide-react";
import FavoriteDestinations from "../components/FavoriteDestinations";

export default function Profile({ user, onLogout, settings }) {
  return (
    <main className="app-page profile-page">
      <p className="eyebrow">{settings ? "PREFERENCES" : "YOUR PROFILE"}</p>
      <h1>{settings ? "Settings" : "Traveler profile."}</h1>
      <section className="profile-card">
        <div className="profile-avatar">{user.displayName?.[0] || "T"}</div>
        <div>
          <h2>{user.displayName || "Traveler"}</h2>
          <p>{user.email}</p>
        </div>
        <button className="outline">Edit profile</button>
      </section>
      <section className="settings-list">
        <FavoriteDestinations firebaseUid={user.uid} />
        <div>
          <h3>Email notifications</h3>
          <button className="toggle">
            <span />
          </button>
        </div>
        <div>
          <h3>Appearance</h3>
          <p>Use the sun/moon switch in the navigation to change your theme.</p>
        </div>
      </section>
      <button className="danger" onClick={onLogout}>
        <LogOut size={17} /> Log out
      </button>
    </main>
  );
}
