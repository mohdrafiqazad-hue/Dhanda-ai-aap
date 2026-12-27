// Competitors ki rating aur reviews ki ginti (Google Places API).
// Google ke niyam: Places ka data save nahi karna, sirf place ID save kar sakte hain.
// Isliye hum ID rakhte hain aur rating har baar taaza laate hain.
import { getDb, save } from "./store.js";
import { isDemo } from "./google.js";

const MAX = 5;
const FIELDS = ["id", "displayName", "formattedAddress", "rating", "userRatingCount", "googleMapsUri"];
const useDemo = () => isDemo() && !process.env.GOOGLE_PLACES_API_KEY;

export const placesReady = () => useDemo() || Boolean(process.env.GOOGLE_PLACES_API_KEY);

const demoPlaces = [
  { id: "demo-gupta", name: "Gupta General Store (demo)", address: "Lucknow", rating: 4.5, reviews: 86, mapsUrl: null },
  { id: "demo-fresh", name: "Fresh Mart (demo)", address: "Lucknow", rating: 4.0, reviews: 142, mapsUrl: null },
  { id: "demo-verma", name: "Verma Kirana (demo)", address: "Lucknow", rating: 3.8, reviews: 19, mapsUrl: null },
];

async function places(path, { method = "GET", body, mask }) {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) throw new Error("GOOGLE_PLACES_API_KEY set nahi hai. README ke 'Competitor tracking' steps dekhein.");
  const res = await fetch(`https://places.googleapis.com/v1/${path}`, {
    method,
    headers: { "X-Goog-Api-Key": key, "X-Goog-FieldMask": mask, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Google Places error ${res.status}: ${data.error?.message || res.statusText}`);
  return data;
}

const tidy = (p) => ({
  id: p.id,
  name: p.displayName?.text || "Business",
  address: p.formattedAddress || "",
  rating: p.rating ?? null,
  reviews: p.userRatingCount ?? 0,
  mapsUrl: p.googleMapsUri || null,
});

export async function searchCompetitors(query) {
  const textQuery = String(query || "").trim().slice(0, 200);
  if (!textQuery) throw new Error("Kya dhundhna hai, wo likhein (jaise: kirana store Aliganj Lucknow).");
  if (useDemo()) return demoPlaces;
  const data = await places("places:searchText", {
    method: "POST",
    body: { textQuery, pageSize: 10 },
    mask: FIELDS.map((f) => `places.${f}`).join(","),
  });
  return (data.places || []).map(tidy);
}

export function addCompetitor(id) {
  const db = getDb();
  if (!/^[A-Za-z0-9_-]{5,300}$/.test(String(id || ""))) throw new Error("Ye business nahi jud paaya.");
  if (db.competitorIds.includes(id)) throw new Error("Ye pehle se list me hai.");
  if (db.competitorIds.length >= MAX) throw new Error(`Zyada se zyada ${MAX} competitors rakh sakte hain. Pehle koi ek hatayein.`);
  db.competitorIds.push(id);
  save();
}

export function removeCompetitor(id) {
  const db = getDb();
  db.competitorIds = db.competitorIds.filter((x) => x !== id);
  save();
}

export async function listCompetitors() {
  const db = getDb();
  const own = {
    name: db.google.locationTitle || db.settings.businessName || "Aapka business",
    rating: db.reviewSummary?.average || null,
    reviews: db.reviewSummary?.total ?? null,
  };
  const list = await Promise.all(
    db.competitorIds.map(async (id) => {
      try {
        if (useDemo()) return demoPlaces.find((p) => p.id === id) || { id, error: "Demo me ye business nahi hai." };
        return tidy(await places(`places/${encodeURIComponent(id)}`, { mask: FIELDS.join(",") }));
      } catch (e) {
        return { id, error: e.message };
      }
    }),
  );
  return { own, competitors: list, ready: placesReady(), suggestion: [db.settings.businessType, db.settings.city].filter(Boolean).join(" ") };
}
