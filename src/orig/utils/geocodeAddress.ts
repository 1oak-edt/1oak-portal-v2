// Looks a street address up on a map, using OpenStreetMap's public Nominatim service. Nothing is sent until someone
// presses "Locate comps"; only the comp's address text is sent. Nominatim asks for at most one request a second.

export interface GeoHit {
  lat: number;
  lon: number;
  label: string;
}

export const GEOCODE_GAP_MS = 1100;

interface DealPlace {
  city?: string | null;
  state?: string | null;
}

// A comp's address is often just a street. When it names neither the deal's city nor its state, search near the deal.
export function buildGeocodeQuery(address: string, deal: DealPlace): string {
  const a = address.trim();
  const city = deal.city?.trim();
  const state = deal.state?.trim();
  const mentionsCity = city ? a.toLowerCase().includes(city.toLowerCase()) : false;
  const mentionsState = state ? new RegExp(`\\b${state.replace(/[^a-z]/gi, "")}\\b`, "i").test(a) : false;
  if (mentionsCity || mentionsState) return a;
  return [a, city, state].filter(Boolean).join(", ");
}

export async function geocodeAddress(query: string, signal?: AbortSignal): Promise<GeoHit | null> {
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=us&q=${encodeURIComponent(query)}`;
  const res = await fetch(url, { signal, headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`The map lookup service answered ${res.status}.`);
  const rows = (await res.json()) as { lat: string; lon: string; display_name?: string }[];
  const hit = rows[0];
  if (!hit) return null;
  const lat = Number(hit.lat);
  const lon = Number(hit.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  return { lat, lon, label: hit.display_name ?? query };
}
