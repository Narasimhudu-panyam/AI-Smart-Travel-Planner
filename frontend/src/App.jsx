import React, { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import Navbar from "./components/Navbar";
import ProtectedRoute from "./components/ProtectedRoute";
import CreateTrip from "./pages/CreateTrip";
import Dashboard from "./pages/Dashboard";
import History from "./pages/History";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Profile from "./pages/Profile";
import Register from "./pages/Register";
import TripDetails from "./pages/TripDetails";
import { logout, subscribeToAuth } from "./services/firebase";

function Shell({ user, setUser, dark, setDark }) {
  const navigate = useNavigate();
  const location = useLocation();

  async function signOut() {
    await logout();
    setUser(null);
    navigate("/");
  }

  const plain = ["/login", "/register"].includes(location.pathname);

  return (
    <>
      <Navbar user={user} onLogout={signOut} dark={dark} setDark={setDark} plain={plain} />
      <Routes>
        <Route path="/" element={<Home user={user} />} />
        <Route path="/login" element={user ? <Navigate to="/dashboard" replace /> : <Login onLogin={setUser} />} />
        <Route path="/register" element={user ? <Navigate to="/dashboard" replace /> : <Register onLogin={setUser} />} />
        <Route element={<ProtectedRoute user={user} />}>
          <Route path="/dashboard" element={<Dashboard user={user} />} />
          <Route path="/create-trip" element={<CreateTrip user={user} />} />
          <Route path="/trip/:id" element={<TripDetails user={user} />} />
          <Route path="/history" element={<History user={user} />} />
          <Route path="/profile" element={<Profile user={user} onLogout={signOut} />} />
          <Route path="/settings" element={<Profile user={user} onLogout={signOut} settings />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

export default function App() {
  const [user, setUser] = useState(null);
  const [dark, setDark] = useState(false);

  useEffect(() => subscribeToAuth(setUser), []);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);

  return (
    <BrowserRouter>
      <Shell user={user} setUser={setUser} dark={dark} setDark={setDark} />
    </BrowserRouter>
  );
}
