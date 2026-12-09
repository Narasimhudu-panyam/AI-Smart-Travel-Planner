import React, { useState } from "react";
import { NavLink } from "react-router-dom";
import { Menu, Moon, Plane, Sun, UserRound } from "lucide-react";

export default function Navbar({ user, onLogout, dark, setDark, plain }) {
  const [open, setOpen] = useState(false);

  return (
    <header className={`nav ${plain ? "nav-plain" : ""}`}>
      <NavLink className="logo" to="/">
        <span><Plane size={19} /></span>
        TravelFlow
      </NavLink>
      <button className="mobile-menu" onClick={() => setOpen(!open)} aria-label="Menu">
        <Menu />
      </button>
      <nav className={open ? "open" : ""}>
        {!user ? (
          <>
            <a href="/#features">Features</a>
            <a href="/#about">About</a>
            <a href="/#contact">Contact</a>
          </>
        ) : (
          <>
            <NavLink to="/dashboard">Dashboard</NavLink>
            <NavLink to="/history">My Trips</NavLink>
          </>
        )}
        <button className="theme" onClick={() => setDark(!dark)} aria-label="Toggle dark mode">
          {dark ? <Sun size={18} /> : <Moon size={18} />}
        </button>
        {user ? (
          <>
            <NavLink className="profile-link" to="/profile">
              <UserRound size={17} />
              {user.displayName?.split(" ")[0] || "Profile"}
            </NavLink>
            <button className="logout-link" onClick={onLogout}>Logout</button>
          </>
        ) : (
          <>
            <NavLink className="login-link" to="/login">Login</NavLink>
            <NavLink className="button small" to="/register">Get started</NavLink>
          </>
        )}
      </nav>
    </header>
  );
}
