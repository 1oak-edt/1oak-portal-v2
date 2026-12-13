import L from "leaflet";
import { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from "react-leaflet";
import type { Lead, PropertyAddress } from "../../types";
import { propertyPins } from "../../utils/addresses";
import { buildGeocodeQuery, geocodeAddress, GEOCODE_GAP_MS } from "../../utils/geocodeAddress";
import { rentMonthly, salePricePerUnit, type CompGeo, type RentComp, type SaleComp, type Underwriting } from "../../utils/underwriting";
import { money } from "../../utils/underwritingFormat";

type Kind = "sale" | "rent";
interface MapComp {
  key: string;
  kind: Kind;
  n: number; // 1-based row number within its own table
  comp: SaleComp | RentComp;
}

const SALE_COLOR = "#E4C386";
const RENT_COLOR = "#232C17";

const labelOf = (c: MapComp) => `${c.kind === "sale" ? "S" : "R"}${c.n}`;
const hasPoint = (c: CompGeo): c is CompGeo & { lat: number; lon: number } =>
  typeof c.lat === "number" && Number.isFinite(c.lat) && typeof c.lon === "number" && Number.isFinite(c.lon);

function compIcon(c: MapComp, dim: boolean) {
  const sale = c.kind === "sale";
  return L.divIcon({
    className: "",
    html: `<div style="width:30px;height:30px;border-radius:50%;background:${sale ? SALE_COLOR : RENT_COLOR};color:${sale ? "#232C17" : "#FAF6EC"};border:2px solid ${sale ? "#232C17" : "#E4C386"};display:flex;align-items:center;justify-content:center;font:700 11px Arial,sans-serif;box-shadow:0 1px 4px rgba(0,0,0,.45);opacity:${dim ? 0.5 : 1}">${labelOf(c)}</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
}

const subjectIcon = L.divIcon({
  className: "",
  html: `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
    <path d="M15 2c-6 0-10 4.5-10 10 0 7.5 10 16 10 16s10-8.5 10-16c0-5.5-4-10-10-10z" fill="#FFFFFF" stroke="#232C17" stroke-width="2"/>
    <circle cx="15" cy="12" r="4" fill="#232C17"/>
  </svg>`,
  iconSize: [30, 30],
  iconAnchor: [15, 28],
});

// A white numbered pin for one of the deal's properties, matching the numbering on the Overview map.
function subjectNumberIcon(n: number, faded: boolean) {
  return L.divIcon({
    className: "",
    html: `<svg width="34" height="34" viewBox="0 0 34 34" xmlns="http://www.w3.org/2000/svg" style="opacity:${faded ? 0.65 : 1};filter:drop-shadow(0 1px 2px rgba(0,0,0,.45))">
      <path d="M17 2c-6.6 0-11 5-11 11 0 8.2 11 19 11 19s11-10.8 11-19c0-6-4.4-11-11-11z" fill="#FFFFFF" stroke="#232C17" stroke-width="2"/>
      <text x="17" y="17.5" text-anchor="middle" font-family="Arial,sans-serif" font-size="13" font-weight="700" fill="#232C17">${n}</text>
    </svg>`,
    iconSize: [34, 34],
    iconAnchor: [17, 31],
  });
}

// Fits the view to every pin whenever the set of pins changes (not while one is being dragged).
function FitToPins({ points, fitKey }: { points: [number, number][]; fitKey: string }) {
  const map = useMap();
  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1) map.setView(points[0], 15);
    else map.fitBounds(L.latLngBounds(points), { padding: [36, 36], maxZoom: 16 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey, map]);
  return null;
}

function PlaceOnClick({ active, onPlace }: { active: boolean; onPlace: (lat: number, lon: number) => void }) {
  const map = useMap();
  useEffect(() => {
    map.getContainer().style.cursor = active ? "crosshair" : "";
    return () => {
      map.getContainer().style.cursor = "";
    };
  }, [active, map]);
  useMapEvents({
    click: (e) => {
      if (active) onPlace(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

interface Props {
  uw: Underwriting;
  lead: Lead;
  addresses?: PropertyAddress[];
  update: (fn: (u: Underwriting) => Underwriting) => void;
}

export function CompsMap({ uw, lead, addresses = [], update }: Props) {
  const [show, setShow] = useState<Record<Kind, boolean>>({ sale: true, rent: true });
  const [placing, setPlacing] = useState<string | null>(null); // key of the comp waiting for a map click
  const [busy, setBusy] = useState<{ done: number; total: number } | null>(null);
  const [failed, setFailed] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const cancel = useRef(false);

  useEffect(() => {
    cancel.current = false;
    return () => {
      cancel.current = true;
    };
  }, []);

  const comps: MapComp[] = useMemo(
    () => [
      ...uw.saleComps.map((c, i): MapComp => ({ key: `sale:${c.id}`, kind: "sale", n: i + 1, comp: c })),
      ...uw.rentComps.map((c, i): MapComp => ({ key: `rent:${c.id}`, kind: "rent", n: i + 1, comp: c })),
    ],
    [uw.saleComps, uw.rentComps]
  );

  // Every property of the deal, as pinned on the Overview map: one for a single-property deal, a numbered pin for each otherwise.
  const multi = addresses.length > 0;
  const properties = useMemo(
    () => propertyPins(lead, addresses),
    [lead.property_address, lead.city, lead.state, lead.latitude, lead.longitude, addresses]
  );
  const subjects = properties.filter((p) => p.point);
  const missing = properties.filter((p) => !p.point);
  const subject: [number, number] | null = subjects[0]?.point ?? null;

  // A comp needs locating when it has an address but no pin, or when its auto-found pin was for an older address.
  const needsLocating = (c: MapComp) => {
    const addr = c.comp.address.trim();
    if (!addr) return false;
    if (!hasPoint(c.comp)) return true;
    return c.comp.geoFor !== undefined && c.comp.geoFor !== addr;
  };
  const toLocate = comps.filter(needsLocating);
  const pinned = comps.filter((c) => hasPoint(c.comp));
  const visible = pinned.filter((c) => show[c.kind]);
  const unpinned = comps.filter((c) => !hasPoint(c.comp));

  const points: [number, number][] = [
    ...visible.map((c) => [(c.comp as Required<CompGeo>).lat, (c.comp as Required<CompGeo>).lon] as [number, number]),
    ...subjects.map((p) => p.point as [number, number]),
  ];
  // Changes only when pins are added, removed or toggled, so dragging a pin does not re-zoom the map.
  const fitKey = `${visible.map((c) => c.key).join("|")}#${subjects.map((p) => p.id).join(",")}`;

  function setGeo(c: MapComp, geo: CompGeo) {
    const patch = { lat: geo.lat, lon: geo.lon, geoFor: geo.geoFor };
    update((u) =>
      c.kind === "sale"
        ? { ...u, saleComps: u.saleComps.map((x) => (x.id === c.comp.id ? { ...x, ...patch } : x)) }
        : { ...u, rentComps: u.rentComps.map((x) => (x.id === c.comp.id ? { ...x, ...patch } : x)) }
    );
  }

  async function locateAll() {
    const todo = comps.filter(needsLocating);
    if (todo.length === 0) return;
    setError(null);
    setFailed(new Set());
    setBusy({ done: 0, total: todo.length });
    const misses = new Set<string>();
    for (let i = 0; i < todo.length; i++) {
      if (cancel.current) return;
      const c = todo[i];
      const addr = c.comp.address.trim();
      try {
        const hit = await geocodeAddress(buildGeocodeQuery(addr, lead));
        if (cancel.current) return;
        if (hit) setGeo(c, { lat: hit.lat, lon: hit.lon, geoFor: addr });
        else misses.add(c.key);
      } catch (e) {
        setError(e instanceof Error ? e.message : "The map lookup failed.");
        break;
      }
      setBusy({ done: i + 1, total: todo.length });
      if (i < todo.length - 1) await new Promise((r) => setTimeout(r, GEOCODE_GAP_MS));
    }
    if (!cancel.current) {
      setFailed(misses);
      setBusy(null);
    }
  }

  // 1 for the main address, 2, 3... for additional ones; none when the comp applies to every property.
  const propertyNumber = (id?: string | null): number | null => {
    if (id === "main") return addresses.length > 0 ? 1 : null;
    const i = id ? addresses.findIndex((a) => a.id === id) : -1;
    return i >= 0 ? i + 2 : null;
  };
  const placingComp = comps.find((c) => c.key === placing) ?? null;
  const total = comps.length;

  return (
    <div className="mt-6">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="text-[12px] font-semibold text-oak-ink">Comparable map</div>
        <div className="flex flex-wrap items-center gap-2 text-[12px]">
          {(["sale", "rent"] as Kind[]).map((k) => (
            <label key={k} className="flex cursor-pointer items-center gap-1.5 text-oak-ink">
              <input type="checkbox" checked={show[k]} onChange={(e) => setShow((p) => ({ ...p, [k]: e.target.checked }))} />
              <span
                className="inline-block h-3 w-3 rounded-full border border-oak-dark"
                style={{ background: k === "sale" ? SALE_COLOR : RENT_COLOR }}
                aria-hidden
              />
              {k === "sale" ? "Sale comps" : "Rent comps"}
            </label>
          ))}
          <button
            type="button"
            onClick={locateAll}
            disabled={toLocate.length === 0 || busy !== null}
            title="Looks each comp's address up on OpenStreetMap (Nominatim) and drops a pin. Only the address text is sent."
            className="rounded-md border border-oak-line px-2.5 py-1 text-[12px] font-semibold text-oak-sage hover:border-oak-sage hover:text-oak-ink disabled:cursor-not-allowed disabled:opacity-40"
          >
            {busy ? `Locating ${busy.done} of ${busy.total}…` : toLocate.length > 0 ? `Locate ${toLocate.length} comp${toLocate.length === 1 ? "" : "s"}` : "All comps located"}
          </button>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-lg border border-oak-line">
        <div style={{ height: 380 }}>
          <MapContainer center={subject ?? [39.8283, -98.5795]} zoom={subject ? 11 : 4} scrollWheelZoom={false} style={{ height: "100%", width: "100%" }}>
            <TileLayer
              url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
              attribution="Tiles &copy; Esri — Source: Esri, Maxar, Earthstar Geographics"
              maxZoom={19}
            />
            <TileLayer url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}" maxZoom={19} />
            <TileLayer url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}" maxZoom={19} />
            <FitToPins points={points} fitKey={fitKey} />
            <PlaceOnClick
              active={placingComp !== null}
              onPlace={(lat, lon) => {
                if (!placingComp) return;
                setGeo(placingComp, { lat, lon, geoFor: undefined });
                setPlacing(null);
              }}
            />
            {subjects.map((p) => (
              <Marker key={p.id} position={p.point as [number, number]} icon={multi ? subjectNumberIcon(p.number, !p.exact) : subjectIcon} zIndexOffset={1000}>
                <Popup>
                  <b>{multi ? `Property ${p.number}` : "Subject property"}</b>
                  <br />
                  {multi ? p.label : lead.borrower_name}
                  {!p.exact && (
                    <>
                      <br />
                      <span style={{ color: "#8A9280" }}>Approximate: placed by city. Drop a precise pin on the Overview map.</span>
                    </>
                  )}
                </Popup>
              </Marker>
            ))}
            {visible.map((c) => {
              const g = c.comp as Required<CompGeo>;
              const dim = !c.comp.include;
              return (
                <Marker
                  key={c.key}
                  position={[g.lat, g.lon]}
                  icon={compIcon(c, dim)}
                  draggable
                  eventHandlers={{
                    dragend: (e) => {
                      const p = (e.target as L.Marker).getLatLng();
                      setGeo(c, { lat: p.lat, lon: p.lng, geoFor: undefined });
                    },
                  }}
                >
                  <Popup>
                    <b>
                      {labelOf(c)} · {c.comp.address || "No address"}
                    </b>
                    <br />
                    {c.comp.type}
                    {"subtype" in c.comp && c.comp.subtype ? ` · ${c.comp.subtype}` : ""}
                    {propertyNumber(c.comp.addressId) ? ` · Property ${propertyNumber(c.comp.addressId)}` : ""}
                    {!c.comp.include && " (not used in the valuation)"}
                    <br />
                    {c.kind === "sale" ? <SaleFacts c={c.comp as SaleComp} /> : <RentFacts c={c.comp as RentComp} />}
                    <br />
                    <span style={{ color: "#8A9280" }}>Drag the pin to correct its position.</span>
                  </Popup>
                </Marker>
              );
            })}
          </MapContainer>
        </div>
        {placingComp && (
          <div className="pointer-events-none absolute inset-x-0 top-2 z-[1000] flex justify-center">
            <div className="pointer-events-auto rounded-md bg-oak-dark px-3 py-1.5 text-[12px] font-medium text-oak-cream shadow-pop">
              Click the map to place {labelOf(placingComp)}
              <button className="ml-3 underline" onClick={() => setPlacing(null)}>
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="mt-2 space-y-1.5 text-[12px] text-oak-sagelight">
        {total === 0 && <div>Add sale or rent comps above, then press Locate to see them on the map.</div>}
        {multi && missing.length > 0 && (
          <div className="text-amber-700">
            {missing.map((p) => `Property ${p.number}`).join(", ")} {missing.length === 1 ? "is" : "are"} not on the map yet. Locate or place {missing.length === 1 ? "it" : "them"} on the Overview map.
          </div>
        )}
        {error && <div className="font-semibold text-red-700">{error} Try again in a moment, or place the pins by hand.</div>}
        {failed.size > 0 && (
          <div className="text-amber-700">
            Couldn't find {failed.size} address{failed.size === 1 ? "" : "es"}. Add the city and state to the address, or place the pin by hand below.
          </div>
        )}
        {unpinned.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span>Not on the map:</span>
            {unpinned.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => setPlacing(c.key)}
                title="Click, then click the map to place this comp"
                className="rounded-full border border-oak-line px-2 py-0.5 text-oak-ink hover:border-oak-sage"
              >
                {labelOf(c)} {c.comp.address.trim() ? c.comp.address.trim().slice(0, 28) : "(no address)"} · place
              </button>
            ))}
          </div>
        )}
        <div>
          Pins are numbered to match the rows above (S = sale comp, R = rent comp). {multi ? "Numbered white pins = the deal's properties, numbered as on the Overview map." : "White pin = subject property."} Locating a comp sends only its address to
          OpenStreetMap's Nominatim search; positions are saved with the underwriting.
        </div>
      </div>
    </div>
  );
}

function SaleFacts({ c }: { c: SaleComp }) {
  const psf = c.sf > 0 && c.price > 0 ? money(c.price / c.sf, 0) : null;
  const perUnit = salePricePerUnit(c);
  return (
    <>
      {c.price > 0 ? money(c.price) : "No price"}
      {psf ? ` · ${psf}/SF` : ""}
      {perUnit != null ? ` · ${money(perUnit, 0)}/unit` : ""}
      {c.capRate ? ` · ${c.capRate.toFixed(2)}% cap` : ""}
      {c.yearBuilt ? ` · built ${c.yearBuilt}` : ""}
    </>
  );
}

function RentFacts({ c }: { c: RentComp }) {
  return (
    <>
      {c.rentPsf > 0 ? `${money(c.rentPsf, 2)}/SF/yr` : "No rent"}
      {rentMonthly(c) > 0 ? ` · ${money(rentMonthly(c), 0)}/mo` : ""}
      {c.sf > 0 ? ` · ${c.sf.toLocaleString()} SF` : ""}
      {c.leaseType ? ` · ${c.leaseType}` : ""}
    </>
  );
}
