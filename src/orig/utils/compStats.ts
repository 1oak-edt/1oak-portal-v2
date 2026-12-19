import {
  compInScope,
  rentMonthly,
  rowAnnualRent,
  rowProperty,
  rowTotalSf,
  salePricePerUnit,
  type PropertyScope,
  type RentComp,
  type SaleComp,
  type Underwriting,
} from "./underwriting";

// Plain statistics over comps for the comps dashboard. Only included comps with the figures needed count, exactly as
// they do in the valuation, so the dashboard never disagrees with the numbers it sits above.

const finite = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
export const avg = (xs: number[]): number | null => (xs.length ? sum(xs) / xs.length : null);
export const median = (xs: number[]): number | null => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const range = (xs: number[]) => ({ min: xs.length ? Math.min(...xs) : null, max: xs.length ? Math.max(...xs) : null });

export interface SaleStats {
  n: number; // included comps with a price and SF
  total: number; // all sale comps in view
  psfAvg: number | null;
  psfMedian: number | null;
  psfMin: number | null;
  psfMax: number | null;
  capAvg: number | null;
  capMin: number | null;
  capMax: number | null;
  priceAvg: number | null;
  perUnitAvg: number | null; // multifamily comps with units
  perUnitN: number;
  domAvg: number | null;
  yearAvg: number | null;
}

export const usableSale = (c: SaleComp) => c.include && finite(c.price) && c.price > 0 && finite(c.sf) && c.sf > 0;
export const usableRent = (c: RentComp) => c.include && finite(c.rentPsf) && c.rentPsf > 0;

export function saleStats(all: SaleComp[]): SaleStats {
  const cs = all.filter(usableSale);
  const psf = cs.map((c) => c.price / c.sf);
  const caps = cs.filter((c) => finite(c.capRate) && c.capRate > 0).map((c) => c.capRate);
  const ppu = cs.map(salePricePerUnit).filter(finite);
  const dom = cs.filter((c) => finite(c.daysOnMarket) && (c.daysOnMarket as number) > 0).map((c) => c.daysOnMarket as number);
  const years = cs.filter((c) => finite(c.yearBuilt) && (c.yearBuilt as number) > 1700).map((c) => c.yearBuilt as number);
  return {
    n: cs.length,
    total: all.length,
    psfAvg: avg(psf),
    psfMedian: median(psf),
    psfMin: range(psf).min,
    psfMax: range(psf).max,
    capAvg: avg(caps),
    capMin: range(caps).min,
    capMax: range(caps).max,
    priceAvg: avg(cs.map((c) => c.price)),
    perUnitAvg: avg(ppu),
    perUnitN: ppu.length,
    domAvg: avg(dom),
    yearAvg: avg(years),
  };
}

export interface RentStats {
  n: number;
  total: number;
  psfAvg: number | null; // $/SF/yr
  psfMedian: number | null;
  psfMin: number | null;
  psfMax: number | null;
  moAvg: number | null; // $/MO
  sfAvg: number | null;
}

export function rentStats(all: RentComp[]): RentStats {
  const cs = all.filter(usableRent);
  const psf = cs.map((c) => c.rentPsf);
  return {
    n: cs.length,
    total: all.length,
    psfAvg: avg(psf),
    psfMedian: median(psf),
    psfMin: range(psf).min,
    psfMax: range(psf).max,
    moAvg: avg(cs.map((c) => rentMonthly(c)).filter((x) => x > 0)),
    sfAvg: avg(cs.filter((c) => finite(c.sf) && c.sf > 0).map((c) => c.sf)),
  };
}

export interface SubjectFigures {
  sf: number;
  units: number;
  currentPsf: number | null; // in-place rent $/SF/yr from the asset mix
  proformaPsf: number | null;
}

// The subject's own rent per SF from the asset mix: the whole deal, or one property's rows.
export function subjectFigures(uw: Underwriting, scope?: PropertyScope): SubjectFigures {
  const rows = scope ? uw.mix.filter((m) => rowProperty(m, scope.valid) === scope.property) : uw.mix;
  const sf = sum(rows.map(rowTotalSf));
  const cur = sum(rows.map((m) => rowAnnualRent(m, "current")));
  const pro = sum(rows.map((m) => rowAnnualRent(m, "proforma")));
  return { sf, units: sum(rows.map((m) => (finite(m.units) ? m.units : 0))), currentPsf: sf > 0 && cur > 0 ? cur / sf : null, proformaPsf: sf > 0 && pro > 0 ? pro / sf : null };
}

// ---- Comp types. Sale comps split by asset type (Multifamily vs Retail...); rent comps by asset type and, within it, by
// sub-type (3 Bed / 2 Bath vs 2 Bed / 2 Bath, Anchor vs Inline...). A segment with no subtype means the whole asset type.
export interface CompSegment {
  key: string;
  type: string;
  subtype?: string;
  label: string;
}
const segKey = (type: string, subtype?: string) => (subtype ? `${type}\u0000${subtype}` : type);
export const inSegment = (c: { type: string; subtype?: string }, seg?: CompSegment | null) =>
  !seg || (c.type === seg.type && (!seg.subtype || c.subtype === seg.subtype));

// Asset types among the sale comps, in the order they first appear.
export function saleSegments(cs: SaleComp[]): CompSegment[] {
  const types = Array.from(new Set(cs.map((c) => c.type).filter(Boolean)));
  return types.map((type) => ({ key: segKey(type), type, label: type }));
}

// Asset types among the rent comps, each followed by its sub-types (when the type has more than one, or a single named one).
export function rentSegments(cs: RentComp[]): CompSegment[] {
  const out: CompSegment[] = [];
  const types = Array.from(new Set(cs.map((c) => c.type).filter(Boolean)));
  for (const type of types) {
    out.push({ key: segKey(type), type, label: type });
    const subs = Array.from(new Set(cs.filter((c) => c.type === type && c.subtype).map((c) => c.subtype as string)));
    for (const subtype of subs) out.push({ key: segKey(type, subtype), type, subtype, label: types.length > 1 ? `${type} · ${subtype}` : subtype });
  }
  return out;
}

// Types leased by the unit (apartments, homes, keys), where rent per unit per month is the figure to compare. Commercial
// space (a restaurant, an office suite) compares on $/SF/yr instead, however many suites it has.
export const UNIT_RENT_TYPES = ['Multifamily', 'Single-Family / SFR', 'Hospitality'];
export const comparesPerUnit = (seg?: CompSegment | null) => !!seg?.subtype && UNIT_RENT_TYPES.includes(seg.type);

export interface SubjectSegment extends SubjectFigures {
  unitRentCurrent: number | null; // subject average rent / unit / mo, weighted by units
  unitRentProforma: number | null;
}

// The subject's own figures for one comp type: its mix rows of that asset type (and sub-type).
export function subjectSegment(uw: Underwriting, scope: PropertyScope | undefined, seg: CompSegment | null | undefined): SubjectSegment {
  const rows = uw.mix.filter((m) => (!scope || rowProperty(m, scope.valid) === scope.property) && inSegment({ type: m.type, subtype: m.subtype }, seg));
  const sf = sum(rows.map(rowTotalSf));
  const units = sum(rows.map((m) => (finite(m.units) ? m.units : 0)));
  const cur = sum(rows.map((m) => rowAnnualRent(m, "current")));
  const pro = sum(rows.map((m) => rowAnnualRent(m, "proforma")));
  return {
    sf,
    units,
    currentPsf: sf > 0 && cur > 0 ? cur / sf : null,
    proformaPsf: sf > 0 && pro > 0 ? pro / sf : null,
    unitRentCurrent: units > 0 && cur > 0 ? cur / 12 / units : null,
    unitRentProforma: units > 0 && pro > 0 ? pro / 12 / units : null,
  };
}

// Comps that count for a scope (a property), or all of them when there is none.
export const saleCompsIn = (uw: Underwriting, scope?: PropertyScope) => uw.saleComps.filter((c) => compInScope(c, scope));
export const rentCompsIn = (uw: Underwriting, scope?: PropertyScope) => uw.rentComps.filter((c) => compInScope(c, scope));

// Difference of a from b, as a percentage of b; null when either is missing.
export const diffPct = (a: number | null, b: number | null): number | null => (a != null && b != null && b !== 0 ? (a - b) / b : null);
