import { initializeApp } from "firebase/app";
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from "firebase/auth";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};

const requiredKeys = ["apiKey", "authDomain", "projectId", "storageBucket", "messagingSenderId", "appId"];
const missingFirebaseConfig = requiredKeys.filter((key) => !firebaseConfig[key]);

export let firebaseEnabled = false;
let app = null;
let auth = null;
let provider = null;
export let firebaseInitializationError = null;

if (missingFirebaseConfig.length) {
  firebaseInitializationError = new Error(
    `Firebase configuration is missing: ${missingFirebaseConfig.join(", ")}. Running in offline local auth mode.`,
  );
  console.info("[Auth] Firebase keys not configured. Using local no-API demo auth mode.");
} else {
  try {
    app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    provider = new GoogleAuthProvider();
    firebaseEnabled = true;
  } catch (error) {
    firebaseInitializationError = error instanceof Error ? error : new Error(String(error));
    console.warn("[Auth] Firebase initialization failed; falling back to local auth mode.", error);
  }
}

const configuredApiBase = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";
const isLocalHost =
  typeof window !== "undefined" && ["localhost", "127.0.0.1"].includes(window.location.hostname);
const API_BASE_URL =
  import.meta.env.PROD || isLocalHost
    ? ""
    : configuredApiBase.startsWith("/")
      ? "http://localhost:8000"
      : configuredApiBase.replace(/\/+$/, "");

const LOCAL_USERS_KEY = "travelflow-local-users";
const LOCAL_SESSION_KEY = "travelflow-local-session";

function readLocalUsers() {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_USERS_KEY) || "[]");
  } catch {
    return [];
  }
}

function writeLocalSession(user) {
  if (user) {
    localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(user));
  } else {
    localStorage.removeItem(LOCAL_SESSION_KEY);
  }
  window.dispatchEvent(new Event("travelflow-auth-changed"));
}

function readLocalSession() {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_SESSION_KEY) || "null");
  } catch {
    return null;
  }
}

async function synchronizeUser(user, required = true) {
  try {
    const response = await fetch(`${API_BASE_URL}/api/users`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: user.displayName || user.email?.split("@")[0] || "Traveler",
        email: user.email,
        firebase_uid: user.uid,
        profile_photo: user.photoURL || null,
      }),
    });
    if (!response.ok && required) {
      throw new Error("Signed in, but we could not synchronize your travel profile.");
    }
  } catch (error) {
    if (required) throw error;
  }
}

export function subscribeToAuth(callback) {
  if (auth) {
    return onAuthStateChanged(auth, callback);
  }
  callback(readLocalSession());
  const handler = () => callback(readLocalSession());
  window.addEventListener("travelflow-auth-changed", handler);
  return () => window.removeEventListener("travelflow-auth-changed", handler);
}

export async function loginWithGoogle() {
  if (auth && provider) {
    const user = (await signInWithPopup(auth, provider)).user;
    await synchronizeUser(user);
    return user;
  }
  const demoUser = {
    uid: "demo-traveler",
    displayName: "Demo Traveler",
    email: "traveler@travelflow.local",
    photoURL: null,
  };
  writeLocalSession(demoUser);
  await synchronizeUser(demoUser, false);
  return demoUser;
}

export async function loginWithEmail(email, password) {
  if (auth) {
    const user = (await signInWithEmailAndPassword(auth, email, password)).user;
    await synchronizeUser(user, false);
    return user;
  }
  const normalizedEmail = email.trim().toLowerCase();
  const users = readLocalUsers();
  const matched = users.find((item) => item.email === normalizedEmail);
  if (!matched || matched.password !== password) {
    throw new Error("Invalid email or password. Register a new account or click Google for demo mode.");
  }
  const sessionUser = {
    uid: matched.uid,
    displayName: matched.displayName,
    email: matched.email,
    photoURL: null,
  };
  writeLocalSession(sessionUser);
  await synchronizeUser(sessionUser, false);
  return sessionUser;
}

export async function registerWithEmail(name, email, password) {
  if (auth) {
    const credential = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(credential.user, { displayName: name });
    const user = {
      uid: credential.user.uid,
      email: credential.user.email,
      displayName: name,
      photoURL: credential.user.photoURL || null,
    };
    await synchronizeUser(user, false);
    return user;
  }
  const normalizedEmail = email.trim().toLowerCase();
  const users = readLocalUsers();
  if (users.some((item) => item.email === normalizedEmail)) {
    throw new Error("An account with this email already exists.");
  }
  const newUser = {
    uid: `local-${normalizedEmail.replace(/[^a-z0-9]/g, "-")}`,
    displayName: name.trim() || normalizedEmail.split("@")[0],
    email: normalizedEmail,
    password,
    photoURL: null,
  };
  localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify([...users, newUser]));
  const sessionUser = {
    uid: newUser.uid,
    displayName: newUser.displayName,
    email: newUser.email,
    photoURL: null,
  };
  writeLocalSession(sessionUser);
  await synchronizeUser(sessionUser, false);
  return sessionUser;
}

export async function logout() {
  writeLocalSession(null);
  if (auth) await signOut(auth);
}
