const configuredApiBase = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";
const isLocalHost =
  typeof window !== "undefined" && ["localhost", "127.0.0.1"].includes(window.location.hostname);
const API_BASE_URL =
  import.meta.env.PROD || isLocalHost
    ? ""
    : configuredApiBase.startsWith("/")
      ? "http://localhost:8000"
      : configuredApiBase.replace(/\/+$/, "");

function buildLocalTripPlan(payload) {
  const start = new Date(payload.start_date);
  const end = new Date(payload.end_date);
  const days = Math.max(1, Math.round((end - start) / 86400000) + 1);
  const budget = Number(payload.budget || 1000);
  const itinerary = Array.from({ length: days }, (_, idx) => {
    const dayDate = new Date(start.getTime() + idx * 86400000).toISOString().slice(0, 10);
    const attraction = payload.selected_attractions?.[idx % (payload.selected_attractions?.length || 1)];
    return {
      day: idx + 1,
      date: dayDate,
      activities: [
        {
          time: "09:00",
          place: `Morning Coffee & Walk in ${payload.destination}`,
          duration: "1.5 hours",
          description: `Start day ${idx + 1} exploring central streets and local breakfast spots.`,
          estimated_cost: Math.round((budget / days) * 0.15),
        },
        {
          time: "11:00",
          place: attraction?.name || `${payload.destination} Signature Highlight`,
          duration: "2.5 hours",
          description: attraction?.description || `Discover top sights in ${payload.destination}.`,
          estimated_cost: Math.round((budget / days) * 0.35),
        },
        {
          time: "18:30",
          place: `Evening Dining & Sunset in ${payload.destination}`,
          duration: "2 hours",
          description: `Relaxed dinner tailored to your ${payload.travel_style || "balanced"} style.`,
          estimated_cost: Math.round((budget / days) * 0.3),
        },
      ],
    };
  });

  const plan = {
    id: `local-${Date.now()}`,
    destination: payload.destination,
    summary: `A custom ${days}-day ${payload.travel_style || "balanced"} journey to ${payload.destination} for ${payload.travelers || 1} traveler(s).`,
    currency: payload.currency || "INR",
    start_date: payload.start_date,
    end_date: payload.end_date,
    duration_days: days,
    travelers: payload.travelers || 1,
    travel_style: payload.travel_style || "balanced",
    budget,
    budget_breakdown: {
      accommodation: Math.round(budget * 0.4),
      food: Math.round(budget * 0.25),
      activities: Math.round(budget * 0.2),
      transport: Math.round(budget * 0.15),
    },
    weather: { source: "offline", description: "Pleasant (offline estimate)", temperature_c: 26 },
    itinerary,
    packing_tips: ["Comfortable walking shoes", "Universal power adapter", "Light weather layer"],
    local_tips: ["Keep digital copies of bookings", "Explore local markets in the late afternoon"],
    map_query: payload.destination,
    ai_provider: "local-offline",
  };
  const saved = JSON.parse(localStorage.getItem("travelflow-offline-trips") || "[]");
  localStorage.setItem(
    "travelflow-offline-trips",
    JSON.stringify([{ id: plan.id, user_id: payload.user_id, plan }, ...saved]),
  );
  return plan;
}

export async function generateTrip(payload) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}/api/trips/generate?stream=true`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    return buildLocalTripPlan(payload);
  }

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.detail || "Unable to generate trip.");
  }

  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("text/event-stream") || !response.body) {
    return response.json();
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let plan = null;
  while (true) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
    const events = buffer.split("\n\n");
    buffer = events.pop() || "";
    for (const event of events) {
      const name = event.match(/^event: (.+)$/m)?.[1];
      const data = event.match(/^data: (.+)$/m)?.[1];
      if (!data) continue;
      if (name === "delta") {
        window.dispatchEvent(new CustomEvent("travel-ai-delta", { detail: JSON.parse(data) }));
      }
      if (name === "final") {
        plan = JSON.parse(data);
      }
    }
    if (done) break;
  }
  if (!plan) throw new Error("The itinerary stream ended before a final plan was returned.");
  return plan;
}

export async function fetchTrips(userId) {
  const url = new URL(`${API_BASE_URL}/api/trips`, window.location.origin);
  if (userId) {
    url.searchParams.set("user_id", userId);
  }
  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error("Unable to load trip history.");
    }
    return response.json();
  } catch {
    const saved = JSON.parse(localStorage.getItem("travelflow-offline-trips") || "[]");
    return userId ? saved.filter((t) => !t.user_id || t.user_id === userId) : saved;
  }
}

export async function uploadDocument(file) {
  const formData = new FormData();
  formData.append("file", file);

  try {
    const response = await fetch(`${API_BASE_URL}/api/uploads`, {
      method: "POST",
      body: formData,
    });
    if (!response.ok) {
      throw new Error("Unable to upload document.");
    }
    return response.json();
  } catch {
    return { url: `demo://uploads/${file.name}`, public_id: file.name, resource_type: "demo" };
  }
}

export async function fetchUserProfile(firebaseUid) {
  const url = new URL(`${API_BASE_URL}/api/users/profile`, window.location.origin);
  url.searchParams.set("firebase_uid", firebaseUid);
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error("Unable to load your profile.");
    return response.json();
  } catch {
    const favs = JSON.parse(localStorage.getItem(`travelflow-favs-${firebaseUid}`) || "[]");
    return { firebase_uid: firebaseUid, favorite_destinations: favs };
  }
}

export async function updateFavoriteDestinations(firebaseUid, favoriteDestinations) {
  const url = new URL(`${API_BASE_URL}/api/users/profile`, window.location.origin);
  url.searchParams.set("firebase_uid", firebaseUid);
  try {
    const response = await fetch(url, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ favorite_destinations: favoriteDestinations }),
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.detail || "Unable to update favorite destinations.");
    }
    return response.json();
  } catch {
    localStorage.setItem(`travelflow-favs-${firebaseUid}`, JSON.stringify(favoriteDestinations));
    return { firebase_uid: firebaseUid, favorite_destinations: favoriteDestinations };
  }
}
