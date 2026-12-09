export const interestOptions = [
  "Culture",
  "Food",
  "Nature",
  "Shopping",
  "Adventure",
  "History",
  "Beaches",
  "Nightlife",
  "Wellness",
  "Photography",
];

export const styleOptions = [
  { value: "balanced", label: "Balanced" },
  { value: "budget", label: "Budget" },
  { value: "luxury", label: "Luxury" },
  { value: "adventure", label: "Adventure" },
  { value: "family", label: "Family" },
  { value: "romantic", label: "Romantic" },
];

export const formatCurrency = (value, currency = "INR") =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(
    (currency === "INR" ? value : Number(value || 0) * 83) || 0,
  );
