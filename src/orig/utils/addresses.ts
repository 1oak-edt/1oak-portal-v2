import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../api";
import { geocode as offlineGeocode } from "../data/usGeo";
import type { Lead, PropertyAddress } from "../types";
import { rowProperty, rowTotalSf, uid, type AssetMixRow } from "./underwriting";

export const newAddress = (): PropertyAddress => ({ id: uid(), address: "", city: "", state: "" });

export const addressLine = (a: { address?: string | null; city?: string | null; state?: string | null }) =>
  [a.address?.trim(), [a.city?.trim(), a.state?.trim()].filter(Boolean).join(", ")].filter(Boolean).join(" · ");

export const mainAddressLine = (lead: Lead) => addressLine({ address: lead.property_address, city: lead.city, state: lead.state });

// What an address is called in a picker or table heading: its text when entered, else "Address 2", "Address 3"...
export const addressName = (a: PropertyAddress, index: number) => addressLine(a) || `Address ${index + 2}`;

// One property of the deal as it appears on a map. Property 1 is the main address (the deal's own pin); 2, 3... are the
// additional addresses in the order they were added.
export interface PropertyPin {
  id: string; // "main" or an address id
  number: number;
  label: string;
  point: [number, number] | null;
  // true when the pin was placed or located for this property; false when it is only an approximate spot from the city.
  exact: boolean;
}

export const MAIN_PIN_ID = "main";

const finite = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

export function propertyPins(lead: Lead, addresses: PropertyAddress[]): PropertyPin[] {
  const exact = finite(lead.latitude) && finite(lead.longitude);
  const approx = exact ? null : offlineGeocode(lead.city, lead.state);
  const main: PropertyPin = {
    id: MAIN_PIN_ID,
    number: 1,
    label: mainAddressLine(lead) || "Main address",
    point: exact ? [lead.latitude as number, lead.longitude as number] : approx ? [approx.lat, approx.lon] : null,
    exact,
  };
  return [
    main,
    ...addresses.map((a, i): PropertyPin => ({
      id: a.id,
      number: i + 2,
      label: addressName(a, i),
      point: finite(a.lat) && finite(a.lon) ? [a.lat, a.lon] : null,
      exact: finite(a.lat) && finite(a.lon),
    })),
  ];
}

// What is known about one property: when it was built and last renovated (from the Overview page) and its total square
// footage (from its Asset Type & Mix rows, SF per unit x units).
export interface PropertyFacts {
  yearBuilt: number | null;
  yearRenovated: number | null;
  sf: number;
}

const year = (n: unknown): number | null => (typeof n === "number" && Number.isFinite(n) && n >= 1700 && n <= 2100 ? Math.round(n) : null);

// Facts for every property, keyed by "main" or the address id.
export function propertyFacts(lead: Lead, addresses: PropertyAddress[], mix: AssetMixRow[]): Record<string, PropertyFacts> {
  const valid = new Set(addresses.map((a) => a.id));
  const out: Record<string, PropertyFacts> = { [MAIN_PIN_ID]: { yearBuilt: year(lead.year_built), yearRenovated: year(lead.year_renovated), sf: 0 } };
  for (const a of addresses) out[a.id] = { yearBuilt: year(a.year_built), yearRenovated: year(a.year_renovated), sf: 0 };
  for (const m of mix) {
    const f = out[rowProperty(m, valid)];
    const sf = rowTotalSf(m);
    if (f && Number.isFinite(sf)) f.sf += sf;
  }
  return out;
}

// What to search for to find an additional address: its own text plus its own city and state.
export const addressQuery = (a: PropertyAddress) => [a.address.trim(), a.city.trim(), a.state.trim()].filter(Boolean).join(", ");

// The deal's additional addresses, edited from Overview and from Asset Type & Mix. The list lives on the deal, so both
// places always show the same addresses. Edits show at once and are saved in order; the list is only re-read from the
// deal when no save is in flight, so a quick second edit isn't overwritten by the first save coming back.
export function useAddresses(lead: Lead, onUpdated: (lead: Lead) => void) {
  const [addresses, setAddresses] = useState<PropertyAddress[]>(lead.additional_addresses ?? []);
  const [error, setError] = useState<string | null>(null);
  const inflight = useRef(0);
  const chain = useRef<Promise<unknown>>(Promise.resolve());
  const onUpdatedRef = useRef(onUpdated);
  onUpdatedRef.current = onUpdated;

  useEffect(() => {
    if (inflight.current === 0) setAddresses(lead.additional_addresses ?? []);
  }, [lead.id, lead.updated_at, lead.additional_addresses]);

  const commit = useCallback(
    (next: PropertyAddress[]) => {
      setAddresses(next);
      setError(null);
      inflight.current += 1;
      chain.current = chain.current
        .then(() => api.updateLead(lead.id, { additional_addresses: next }))
        .then((updated) => onUpdatedRef.current(updated))
        .catch(() => setError("Couldn't save the address change. Please try again."))
        .finally(() => {
          inflight.current -= 1;
        });
    },
    [lead.id]
  );

  return { addresses, commit, error };
}
