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

// Comps that count for a scope (a property), or all of them when there is none.
export const saleCompsIn = (uw: Underwriting, scope?: PropertyScope) => uw.saleComps.filter((c) => compInScope(c, scope));
export const rentCompsIn = (uw: Underwriting, scope?: PropertyScope) => uw.rentComps.filter((c) => compInScope(c, scope));

// Difference of a from b, as a percentage of b; null when either is missing.
export const diffPct = (a: number | null, b: number | null): number | null => (a != null && b != null && b !== 0 ? (a - b) / b : null);
