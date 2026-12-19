import type { Lead } from "../types";

// All percentage inputs are stored as plain percent numbers (6.5 = 6.5%), matching Lead.interest_rate.

export const LEASE_TYPES = ["NNN", "Modified Gross", "Full Service / Gross"] as const;
export const VALUE_BASES = ["current", "proforma", "salesComps", "manual"] as const;
export type ValueBasis = (typeof VALUE_BASES)[number];
export const DAY_COUNTS = ["30/360", "Actual/360"] as const;
export type DayCount = (typeof DAY_COUNTS)[number];

// sf is per unit; currentRent and proformaRent are monthly $ per unit. Totals and annual rent multiply out by units.
export interface AssetMixRow {
  id: string;
  // Which of the deal's addresses this component belongs to. Missing or null means the main address, which is how
  // every underwriting saved before multiple addresses existed reads, so those load exactly as they were.
  addressId?: string | null;
  type: string;
  // Space type within the asset type (Flex, Coworking, Anchor... or, for Multifamily, the unit mix such as "2 Bed / 2 Bath").
  subtype?: string;
  sf: number;
  units: number;
  currentRent: number;
  proformaRent: number;
  leaseStart: string;
  leaseEnd: string;
  description: string;
  // A vacant space: it collects no rent in place (currentRent is 0) but keeps its pro forma rent for lease-up.
  vacant?: boolean;
}

export const rowTotalSf = (m: AssetMixRow) => num(m.sf) * num(m.units);
export const rowAnnualRent = (m: AssetMixRow, which: "current" | "proforma") =>
  (which === "current" && m.vacant ? 0 : num(which === "current" ? m.currentRent : m.proformaRent)) * num(m.units) * 12;

// Monthly collections for a row: rent per unit per month x units.
export const rowMonthlyRent = (m: AssetMixRow, which: "current" | "proforma") =>
  (which === "current" && m.vacant ? 0 : num(which === "current" ? m.currentRent : m.proformaRent)) * num(m.units);

export function newMixRow(type: string, addressId: string | null = null): AssetMixRow {
  // addressId is only written for an additional address, so main-address rows keep the shape they always had.
  return {
    id: uid(),
    ...(addressId ? { addressId } : {}),
    type,
    sf: 0,
    units: 1,
    currentRent: 0,
    proformaRent: 0,
    leaseStart: "",
    leaseEnd: "",
    description: "",
  };
}

// The address a component is shown under. A component pointing at an address that has since been removed falls back
// to the main address, so nothing disappears from the table or from the totals.
export const rowAddressKey = (m: AssetMixRow, validIds: ReadonlySet<string>): string | null =>
  m.addressId && validIds.has(m.addressId) ? m.addressId : null;

export function newPnLNote(author: string, body: string): PnLNote {
  return { id: uid(), author, body, created_at: new Date().toISOString() };
}

// Where a comp sits on the comparable map. Set by "Locate comps" (geoFor is the address text it was found for, so a changed
// address is noticed) or by placing / dragging the pin by hand (no geoFor, so it is never overwritten).
export interface CompGeo {
  lat?: number;
  lon?: number;
  geoFor?: string;
  // Which subject property the comp applies to when the deal has more than one: "main", an additional address's id, or
  // missing, which means every property (how every comp saved before this reads).
  addressId?: string | null;
}

export interface SaleComp extends CompGeo {
  id: string;
  address: string;
  type: string;
  saleDate: string;
  price: number;
  sf: number;
  capRate: number;
  include: boolean;
  note?: string;
  // Whether the comp is a closed sale or still listed, and how long it has been (or was) on the market.
  status?: "For Sale" | "Sold";
  daysOnMarket?: number;
  // Year the property was built (4 digits). Shown for every comp.
  yearBuilt?: number;
  // Number of units, entered for Multifamily comps. $/Unit is always calculated as price / units, never stored.
  units?: number;
}

// Sale price per unit for a Multifamily comp; null when it isn't multifamily or the price or units are missing.
export const salePricePerUnit = (c: Pick<SaleComp, "type" | "price" | "units">): number | null =>
  c.type === "Multifamily" && (c.units ?? 0) > 0 && c.price > 0 ? c.price / (c.units as number) : null;

export interface RentComp extends CompGeo {
  id: string;
  address: string;
  type: string;
  // Space type within the asset type; matches the sub-types on the Asset Type & Mix rows.
  subtype?: string;
  sf: number;
  // Rent per SF per year. This is the figure every calculation reads, whichever basis the comp was typed in.
  rentPsf: number;
  // Which figure was typed in: "yr" (default, and how every older comp was saved) = $/SF/yr, or "mo" = total rent per month.
  // The other is calculated from it using the comp's SF.
  rentBasis?: "yr" | "mo";
  // Total rent per month ($/MO) as typed. Only meaningful when rentBasis is "mo"; rentPsf is then this x 12 / SF.
  rentMo?: number;
  // Legacy: an earlier release kept a "$/SF/mo" figure here. normalizeUnderwriting folds it back into rentPsf and drops it.
  rentPsfMo?: number;
  leaseType: string;
  include: boolean;
  note?: string;
  status?: "For Lease" | "Leased";
  daysOnMarket?: number;
  // When the lease was (or is to be) signed, YYYY-MM-DD.
  leaseDate?: string;
}

const fin = (n: unknown) => (typeof n === "number" && Number.isFinite(n) ? n : 0);

// Total rent per month for a comp: the typed figure when it was entered monthly, otherwise $/SF/yr x SF / 12.
export const rentMonthly = (c: Pick<RentComp, "rentPsf" | "sf" | "rentBasis" | "rentMo">): number =>
  c.rentBasis === "mo" ? fin(c.rentMo) : (fin(c.rentPsf) * fin(c.sf)) / 12;

// Applies an edit to a rent comp. When the monthly figure is the one being typed, $/SF/yr is recalculated from it
// (rent x 12 / SF) so every calculation, which reads $/SF/yr, stays in step.
export function patchRentComp(c: RentComp, patch: Partial<RentComp>): RentComp {
  const next: RentComp = { ...c, ...patch };
  if (next.rentBasis === "mo" && fin(next.sf) > 0) next.rentPsf = Math.round(((fin(next.rentMo) * 12) / fin(next.sf)) * 10000) / 10000;
  return next;
}

// Changes which of the two rents is typed in without changing either value.
export function switchRentBasis(c: RentComp, basis: "yr" | "mo"): RentComp {
  return basis === "mo" ? { ...c, rentBasis: "mo", rentMo: rentMonthly({ ...c, rentBasis: "yr" }) } : { ...c, rentBasis: "yr" };
}

export interface PnL {
  grossRent: number;
  reimbursements: number;
  otherIncome: number;
  vacancyPct: number;
  otherLossPct: number;
  taxes: number;
  insurance: number;
  utilities: number;
  repairs: number;
  suppliesMaterials: number;
  turnover: number;
  contractServices: number;
  payroll: number;
  marketing: number;
  ga: number;
  legalFees: number;
  otherExpenses: number;
  mgmtFeePct: number;
  reserves: number;
}

export interface UseRow {
  id: string;
  label: string;
  amount: number;
}

// A CoStar submarket overview entered by hand: the market's own vacancy, rent, cap rate and so on, to read the comps and
// the subject against. Zero means "not entered". addressId follows the same convention as a comp's (see CompGeo).
export interface SubmarketStat {
  id: string;
  addressId?: string | null;
  name: string; // the submarket, as CoStar names it
  assetType: string; // the property type the overview is for; blank means any
  period: string; // for example "Q3 2026"
  inventory: number; // SF
  vacancyPct: number;
  askingRentPsf: number; // $/SF/yr
  rentGrowthPct: number; // year over year; may be negative
  capRatePct: number;
  salePsf: number; // market sale price $/SF
  netAbsorption: number; // SF
  underConstruction: number; // SF
  note: string;
}

export const newSubmarket = (assetType = "", addressId?: string | null): SubmarketStat => ({
  id: uid(),
  ...(addressId ? { addressId } : {}),
  name: "",
  assetType,
  period: "",
  inventory: 0,
  vacancyPct: 0,
  askingRentPsf: 0,
  rentGrowthPct: 0,
  capRatePct: 0,
  salePsf: 0,
  netAbsorption: 0,
  underConstruction: 0,
  note: "",
});

export interface PnLNote {
  id: string;
  author: string;
  body: string;
  created_at: string;
}

export interface Underwriting {
  version: 1;
  mix: AssetMixRow[];
  saleComps: SaleComp[];
  rentComps: RentComp[];
  current: PnL;
  proforma: PnL;
  capRateCurrent: number;
  capRateProforma: number;
  valueBasis: ValueBasis;
  manualValue: number;
  ltv: number;
  seniorDebt: number;
  seniorRate: number;
  rate: number;
  termMonths: number;
  interestOnly: boolean;
  amortYears: number;
  dayCount: DayCount;
  originationPct: number;
  exitPct: number;
  interestReserveMonths: number;
  uses: UseRow[];
  pnlNotes: PnLNote[];
  // CoStar submarket overviews. Missing on every underwriting saved before this existed.
  submarkets?: SubmarketStat[];
}

export const INCOME_LINES: { key: keyof PnL; label: string }[] = [
  { key: "grossRent", label: "Base rental income (gross potential rent)" },
  { key: "reimbursements", label: "Expense reimbursements / recoveries" },
  { key: "otherIncome", label: "Other income (parking, laundry, fees)" },
];

export const EXPENSE_LINES: { key: keyof PnL; label: string }[] = [
  { key: "taxes", label: "Real estate taxes" },
  { key: "insurance", label: "Insurance" },
  { key: "utilities", label: "Utilities" },
  { key: "repairs", label: "Repairs & maintenance" },
  { key: "suppliesMaterials", label: "Supplies & materials" },
  { key: "turnover", label: "Turnover" },
  { key: "contractServices", label: "Contract services (landscaping, janitorial, security)" },
  { key: "payroll", label: "Payroll & on-site staff" },
  { key: "marketing", label: "Marketing & leasing" },
  { key: "ga", label: "General & administrative" },
  { key: "legalFees", label: "Legal fees" },
  { key: "otherExpenses", label: "Other operating expenses" },
];

export const uid = () => Math.random().toString(36).slice(2, 10);

export function emptyPnL(): PnL {
  return {
    grossRent: 0,
    reimbursements: 0,
    otherIncome: 0,
    vacancyPct: 5,
    otherLossPct: 0,
    taxes: 0,
    insurance: 0,
    utilities: 0,
    repairs: 0,
    suppliesMaterials: 0,
    turnover: 0,
    contractServices: 0,
    payroll: 0,
    marketing: 0,
    ga: 0,
    legalFees: 0,
    otherExpenses: 0,
    mgmtFeePct: 3,
    reserves: 0,
  };
}

export function defaultUnderwriting(lead: Lead): Underwriting {
  const price = lead.purchase_price ?? 0;
  const ltv = price > 0 && lead.loan_amount > 0 ? Math.round((lead.loan_amount / price) * 1000) / 10 : 65;

  const leadUses = (lead.use_of_proceeds ?? []).filter((u) => u.category !== "Interest Reserve" && u.amount > 0);
  const leadAmount = (category: string) => sum(leadUses.filter((u) => u.category === category).map((u) => u.amount));
  const uses: UseRow[] = [
    { id: uid(), label: "Lien Takeout", amount: leadAmount("Lien Pay-Off") },
    { id: uid(), label: "Closing Costs", amount: 0 },
    { id: uid(), label: "Renovation / CapEx", amount: leadAmount("Renovation") },
    ...leadUses
      .filter((u) => u.category !== "Lien Pay-Off" && u.category !== "Renovation")
      .map((u) => ({ id: uid(), label: u.category, amount: u.amount })),
  ];

  return {
    version: 1,
    mix: [newMixRow(lead.asset_class)],
    saleComps: [],
    rentComps: [],
    current: emptyPnL(),
    proforma: emptyPnL(),
    capRateCurrent: 7,
    capRateProforma: 6.5,
    valueBasis: price > 0 ? "manual" : "current",
    manualValue: price,
    ltv,
    seniorDebt: 0,
    seniorRate: 7,
    rate: lead.interest_rate ?? 10,
    termMonths: lead.term_months ?? 12,
    interestOnly: true,
    amortYears: 30,
    dayCount: "Actual/360",
    originationPct: 1,
    exitPct: 0,
    interestReserveMonths: 0,
    uses,
    pnlNotes: [],
  };
}

const LEGACY_USE_LABELS: Record<string, string> = {
  "Lien pay-off / acquisition": "Lien Takeout",
  "Closing costs & legal": "Closing Costs",
};

// Fills any fields missing from a previously saved document so older saves keep loading as the model grows.
export function normalizeUnderwriting(saved: Partial<Underwriting>, lead: Lead): Underwriting {
  const d = defaultUnderwriting(lead);
  return {
    ...d,
    ...saved,
    version: 1,
    current: { ...d.current, ...saved.current },
    proforma: { ...d.proforma, ...saved.proforma },
    // Older saves entered total SF with optional units; treat missing/zero units as one so their total SF is unchanged.
    mix: saved.mix
      ? saved.mix.map((m) => ({ ...newMixRow(m.type), ...m, units: num(m.units) > 0 ? m.units : 1 }))
      : d.mix,
    saleComps: saved.saleComps ?? [],
    // An earlier release stored a monthly $/SF here. $/SF/yr was always kept alongside it, so nothing is lost by dropping it:
    // the comp simply goes back to being typed in $/SF/yr, with the same value.
    rentComps: (saved.rentComps ?? []).map((c) => {
      if (c.rentPsfMo === undefined && c.rentBasis !== "mo") return c;
      const { rentPsfMo, ...rest } = c;
      return c.rentBasis === "mo" && c.rentMo === undefined ? { ...rest, rentBasis: "yr" as const } : rest;
    }),
    uses: saved.uses ? saved.uses.map((u) => ({ ...u, label: LEGACY_USE_LABELS[u.label] ?? u.label })) : d.uses,
    pnlNotes: saved.pnlNotes ?? [],
    submarkets: saved.submarkets ?? [],
  };
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const mean = (xs: number[]) => (xs.length ? sum(xs) / xs.length : null);
const num = (n: unknown) => (typeof n === "number" && Number.isFinite(n) ? n : 0);

export interface PnLResult {
  pgi: number;
  vacancy: number;
  otherLoss: number;
  egi: number;
  mgmtFee: number;
  totalOpex: number;
  noi: number;
  expenseRatio: number;
}

export function calcPnL(p: PnL): PnLResult {
  const pgi = num(p.grossRent) + num(p.reimbursements) + num(p.otherIncome);
  // Vacancy and other lease losses are taken on base rental income (gross potential rent), not on recoveries or other income
  const vacancy = num(p.grossRent) * (num(p.vacancyPct) / 100);
  const otherLoss = num(p.grossRent) * (num(p.otherLossPct) / 100);
  const egi = pgi - vacancy - otherLoss;
  const mgmtFee = egi * (num(p.mgmtFeePct) / 100);
  const fixed = sum(EXPENSE_LINES.map((l) => num(p[l.key]))) + num(p.reserves);
  const totalOpex = fixed + mgmtFee;
  return { pgi, vacancy, otherLoss, egi, mgmtFee, totalOpex, noi: egi - totalOpex, expenseRatio: egi > 0 ? totalOpex / egi : 0 };
}

// ---- Properties. A deal with additional addresses has several subject properties: "main" and then each address id. A comp
// is linked to one of them, or to none, meaning it applies to every property. Without additional addresses none of this applies.
export const MAIN_PROPERTY = "main";

export interface PropertyScope {
  property: string;
  valid: ReadonlySet<string>; // ids of the deal's additional addresses
}

// Which property a comp is linked to; null when it applies to every property (or points at an address that was removed).
export const compLink = (c: { addressId?: string | null }, valid: ReadonlySet<string>): string | null =>
  c.addressId && (c.addressId === MAIN_PROPERTY || valid.has(c.addressId)) ? c.addressId : null;

// Whether a comp counts for the property: it is linked to it or to nothing. With no scope, every comp counts.
export const compInScope = (c: { addressId?: string | null }, scope?: PropertyScope): boolean => {
  if (!scope) return true;
  const link = compLink(c, scope.valid);
  return link === null || link === scope.property;
};

// The property a mix row belongs to. Rows of a removed address read as the main property, as they do in the table.
export const rowProperty = (m: AssetMixRow, valid: ReadonlySet<string>): string => (m.addressId && valid.has(m.addressId) ? m.addressId : MAIN_PROPERTY);
const rowInScope = (m: AssetMixRow, scope?: PropertyScope) => !scope || rowProperty(m, scope.valid) === scope.property;

// Average rent $/SF/yr for a mix row's type and sub-type. Looks for included rent comps of the same sub-type first, then the
// same asset type, then any comp, so a row without a sub-type gets exactly the average its asset type always had.
export function rentPsfFor(uw: Underwriting, type: string, subtype?: string, scope?: PropertyScope): number | null {
  const rents = uw.rentComps.filter((c) => c.include && num(c.rentPsf) > 0 && compInScope(c, scope));
  const sameType = rents.filter((c) => c.type === type);
  const sameSub = subtype ? sameType.filter((c) => c.subtype === subtype) : [];
  const set = sameSub.length ? sameSub : sameType.length ? sameType : rents;
  return mean(set.map((c) => c.rentPsf));
}

export interface SubtypeStat {
  type: string;
  subtype: string;
  compCount: number; // included rent comps of this type and sub-type
  rentPsf: number | null; // their average $/SF/yr
  rentMo: number | null; // their average $/MO
  units: number; // subject units of this type and sub-type
  inPlace: number | null; // subject average current rent / unit / mo, weighted by units
  proforma: number | null; // subject average pro forma rent / unit / mo, weighted by units
}

// One line per sub-type in use, comparing what the rent comps say with what the subject's own rows have. Empty when no
// row or comp has a sub-type, which is how every underwriting saved before sub-types reads.
export function calcSubtypeStats(uw: Underwriting, scope?: PropertyScope): SubtypeStat[] {
  const keys = new Map<string, { type: string; subtype: string }>();
  const add = (type: string, subtype?: string) => {
    if (subtype) keys.set(`${type}\u0000${subtype}`, { type, subtype });
  };
  const mixRows = uw.mix.filter((m) => rowInScope(m, scope));
  const rentComps = uw.rentComps.filter((c) => compInScope(c, scope));
  mixRows.forEach((m) => add(m.type, m.subtype));
  rentComps.forEach((c) => add(c.type, c.subtype));
  return Array.from(keys.values()).map(({ type, subtype }) => {
    const comps = rentComps.filter((c) => c.include && num(c.rentPsf) > 0 && c.type === type && c.subtype === subtype);
    const rows = mixRows.filter((m) => m.type === type && m.subtype === subtype);
    const units = sum(rows.map((m) => num(m.units)));
    const weighted = (pick: (m: AssetMixRow) => number) =>
      units > 0 ? sum(rows.map((m) => num(pick(m)) * num(m.units))) / units : null;
    return {
      type,
      subtype,
      compCount: comps.length,
      rentPsf: mean(comps.map((c) => c.rentPsf)),
      rentMo: mean(comps.map((c) => rentMonthly(c))),
      units,
      inPlace: weighted((m) => (m.vacant ? 0 : m.currentRent)),
      proforma: weighted((m) => m.proformaRent),
    };
  });
}

export interface TypeStats {
  type: string;
  property?: string; // set when the deal has several properties
  sf: number;
  salePsf: number | null;
  saleCap: number | null;
  saleCount: number;
  saleFallback: boolean;
  rentPsf: number | null;
  rentCount: number;
  rentFallback: boolean;
}

// Comp averages by asset type. With a scope, only that property's rows and the comps linked to it (or to nothing) count.
export function calcTypeStats(uw: Underwriting, scope?: PropertyScope): TypeStats[] {
  const sales = uw.saleComps.filter((c) => c.include && num(c.price) > 0 && num(c.sf) > 0 && compInScope(c, scope));
  const rents = uw.rentComps.filter((c) => c.include && num(c.rentPsf) > 0 && compInScope(c, scope));
  const mixRows = uw.mix.filter((m) => rowInScope(m, scope));
  const types = Array.from(new Set(mixRows.map((m) => m.type)));

  return types.map((type) => {
    const rowSf = sum(mixRows.filter((m) => m.type === type).map(rowTotalSf));
    const typedSales = sales.filter((c) => c.type === type);
    const typedRents = rents.filter((c) => c.type === type);
    const saleFallback = typedSales.length === 0 && sales.length > 0;
    const rentFallback = typedRents.length === 0 && rents.length > 0;
    const saleSet = typedSales.length ? typedSales : sales;
    const rentSet = typedRents.length ? typedRents : rents;
    const caps = saleSet.filter((c) => num(c.capRate) > 0).map((c) => c.capRate);
    return {
      type,
      sf: rowSf,
      salePsf: mean(saleSet.map((c) => c.price / c.sf)),
      saleCap: mean(caps),
      saleCount: saleSet.length,
      saleFallback,
      rentPsf: mean(rentSet.map((c) => c.rentPsf)),
      rentCount: rentSet.length,
      rentFallback,
    };
  });
}

export interface MonthRow {
  month: number;
  beginBal: number;
  interest: number;
  principal: number;
  payment: number;
  endBal: number;
}

function monthlyRate(ratePct: number, dayCount: DayCount) {
  return (num(ratePct) / 100 / 12) * (dayCount === "Actual/360" ? 365 / 360 : 1);
}

export function pmt(r: number, n: number, pv: number) {
  if (n <= 0) return 0;
  if (r === 0) return pv / n;
  return (pv * r) / (1 - Math.pow(1 + r, -n));
}

export function buildSchedule(
  loan: number,
  ratePct: number,
  termMonths: number,
  interestOnly: boolean,
  amortYears: number,
  dayCount: DayCount
): MonthRow[] {
  const n = Math.max(0, Math.round(num(termMonths)));
  const r = monthlyRate(ratePct, dayCount);
  const level = interestOnly || num(amortYears) <= 0 ? 0 : pmt(r, Math.round(amortYears * 12), loan);
  const rows: MonthRow[] = [];
  let bal = loan;
  for (let m = 1; m <= n; m++) {
    const interest = bal * r;
    const principal = level > 0 ? Math.min(bal, Math.max(0, level - interest)) : 0;
    const endBal = bal - principal;
    rows.push({ month: m, beginBal: bal, interest, principal, payment: interest + principal, endBal });
    bal = endBal;
  }
  return rows;
}

// Monthly IRR by bisection; cash flows are one initial outflow followed by inflows so NPV falls monotonically with rate.
export function irr(cashFlows: number[]): number | null {
  const npv = (rate: number) => cashFlows.reduce((acc, cf, t) => acc + cf / Math.pow(1 + rate, t), 0);
  let lo = -0.9;
  let hi = 1;
  if (npv(lo) * npv(hi) > 0) return null;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (npv(lo) * npv(mid) <= 0) hi = mid;
    else lo = mid;
  }
  return (lo + hi) / 2;
}

export interface YearRow {
  year: number;
  interest: number;
  principal: number;
  debtService: number;
  endBal: number;
  dscrCurrent: number | null;
  dscrProforma: number | null;
}

export interface UwResult {
  current: PnLResult;
  proforma: PnLResult;
  subjectSf: number;
  subjectUnits: number;
  mixRent: { current: number; proforma: number };
  grossRentFromMix: { current: boolean; proforma: boolean };
  effectiveGrossRent: { current: number; proforma: number };
  typeStats: TypeStats[];
  // One entry per subject property, each with its own comp averages; empty when the deal has a single property.
  propertyStats: { property: string; stats: TypeStats[] }[];
  salesCompValue: number;
  compWeightedCap: number | null;
  marketRent: number;
  valueCurrent: number;
  valueProforma: number;
  value: number;
  valueBasisLabel: string;
  loan: number;
  attachLtv: number;
  detachLtv: number;
  stabilizedLtv: number;
  valuePsf: number;
  loanPsf: number;
  debtYieldCurrent: number | null;
  debtYieldProforma: number | null;
  seniorInterest: number;
  schedule: MonthRow[];
  years: YearRow[];
  firstYearDebtService: number;
  dscrCurrent: number | null;
  dscrProforma: number | null;
  origFee: number;
  exitFee: number;
  interestReserve: number;
  usesTotal: number;
  usesBalance: number;
  totalInterest: number;
  balloon: number;
  netFunding: number;
  irrMonthly: number | null;
  yieldEffective: number | null;
  yieldNominal: number | null;
  moic: number | null;
  totalProfit: number;
  sensitivity: { cap: number; valueCurrent: number; valueProforma: number; ltvCurrent: number | null; ltvProforma: number | null }[];
}

export const BASIS_LABELS: Record<ValueBasis, string> = {
  current: "Direct cap — current NOI",
  proforma: "Direct cap — pro forma NOI",
  salesComps: "Sales comparison ($/SF)",
  manual: "Purchase price / manual value",
};

// propertyIds are the ids of the deal's additional addresses. When there are any, comp averages are worked out for each
// property from its own comps, and the sale value and market rent add up the properties. When omitted, they are read from the
// links already on the rows and comps. With no additional addresses this is exactly the single-property calculation.
export function computeUnderwriting(uw: Underwriting, propertyIds?: readonly string[]): UwResult {
  // Rent entered in the asset mix drives base rental income; the P&L field is only used when the mix has none.
  const mixRent = {
    current: sum(uw.mix.map((m) => rowAnnualRent(m, "current"))),
    proforma: sum(uw.mix.map((m) => rowAnnualRent(m, "proforma"))),
  };
  const grossRentFromMix = { current: mixRent.current > 0, proforma: mixRent.proforma > 0 };
  const effectiveGrossRent = {
    current: grossRentFromMix.current ? mixRent.current : num(uw.current.grossRent),
    proforma: grossRentFromMix.proforma ? mixRent.proforma : num(uw.proforma.grossRent),
  };
  const current = calcPnL({ ...uw.current, grossRent: effectiveGrossRent.current });
  const proforma = calcPnL({ ...uw.proforma, grossRent: effectiveGrossRent.proforma });
  const subjectSf = sum(uw.mix.map(rowTotalSf));
  const subjectUnits = sum(uw.mix.map((m) => num(m.units)));

  const ids = propertyIds ?? Array.from(new Set([...uw.mix.map((m) => m.addressId), ...uw.saleComps.map((c) => c.addressId), ...uw.rentComps.map((c) => c.addressId)].filter((x): x is string => Boolean(x) && x !== MAIN_PROPERTY)));
  const valid = new Set(ids);
  const propertyStats = ids.length > 0 ? [MAIN_PROPERTY, ...ids].map((property) => ({ property, stats: calcTypeStats(uw, { property, valid }) })) : [];
  const typeStats = ids.length > 0 ? propertyStats.flatMap((x) => x.stats.map((t) => ({ ...t, property: x.property }))) : calcTypeStats(uw);
  const salesCompValue = sum(typeStats.map((t) => (t.salePsf ?? 0) * t.sf));
  const marketRent = sum(typeStats.map((t) => (t.rentPsf ?? 0) * t.sf));
  const capWeights = typeStats.filter((t) => t.saleCap != null && t.sf > 0);
  const capSf = sum(capWeights.map((t) => t.sf));
  const compWeightedCap = capSf > 0 ? sum(capWeights.map((t) => (t.saleCap as number) * t.sf)) / capSf : null;

  const valueAt = (noi: number, cap: number) => (cap > 0 ? noi / (cap / 100) : 0);
  const valueCurrent = valueAt(current.noi, uw.capRateCurrent);
  const valueProforma = valueAt(proforma.noi, uw.capRateProforma);
  const valueByBasis: Record<ValueBasis, number> = {
    current: valueCurrent,
    proforma: valueProforma,
    salesComps: salesCompValue,
    manual: num(uw.manualValue),
  };
  const value = valueByBasis[uw.valueBasis];

  const senior = num(uw.seniorDebt);
  const loan = Math.max(0, (num(uw.ltv) / 100) * value - senior);
  const pct = (x: number, base: number) => (base > 0 ? x / base : 0);
  const stabilizedBase = valueProforma > 0 ? valueProforma : value;

  const schedule = buildSchedule(loan, uw.rate, uw.termMonths, uw.interestOnly, uw.amortYears, uw.dayCount);
  const years: YearRow[] = [];
  const seniorInterest = senior * (num(uw.seniorRate) / 100);
  for (let y = 0; y * 12 < schedule.length; y++) {
    const slice = schedule.slice(y * 12, y * 12 + 12);
    const interest = sum(slice.map((r) => r.interest));
    const principal = sum(slice.map((r) => r.principal));
    // Scale a short final year up to a full year so coverage ratios stay comparable.
    const annualize = 12 / slice.length;
    const ds = (interest + principal) * annualize + seniorInterest;
    years.push({
      year: y + 1,
      interest,
      principal,
      debtService: interest + principal,
      endBal: slice[slice.length - 1].endBal,
      dscrCurrent: ds > 0 ? current.noi / ds : null,
      dscrProforma: ds > 0 ? proforma.noi / ds : null,
    });
  }

  const firstYear = schedule.slice(0, 12);
  const firstYearDebtService = sum(firstYear.map((r) => r.payment)) * (firstYear.length ? 12 / firstYear.length : 0);
  const totalDs = firstYearDebtService + seniorInterest;
  const totalDebt = senior + loan;

  const origFee = loan * (num(uw.originationPct) / 100);
  const exitFee = loan * (num(uw.exitPct) / 100);
  const reserveMonths = Math.min(Math.max(0, Math.round(num(uw.interestReserveMonths))), schedule.length);
  const interestReserve = sum(schedule.slice(0, reserveMonths).map((r) => r.interest));
  const usesTotal = origFee + interestReserve + sum(uw.uses.map((u) => num(u.amount)));

  const balloon = schedule.length ? schedule[schedule.length - 1].endBal : loan;
  const totalInterest = sum(schedule.map((r) => r.interest));
  const netFunding = loan - origFee;
  let irrMonthly: number | null = null;
  let moic: number | null = null;
  if (loan > 0 && netFunding > 0 && schedule.length > 0) {
    const flows = [-netFunding, ...schedule.map((r) => r.payment)];
    flows[flows.length - 1] += balloon + exitFee;
    irrMonthly = irr(flows);
    moic = sum(flows.slice(1)) / netFunding;
  }
  const totalProfit = totalInterest + origFee + exitFee;

  const baseCap = uw.valueBasis === "proforma" ? uw.capRateProforma : uw.capRateCurrent;
  const sensitivity = [-1, -0.5, 0, 0.5, 1].map((delta) => {
    const cap = Math.max(0.5, baseCap + delta);
    const vc = valueAt(current.noi, cap);
    const vp = valueAt(proforma.noi, cap);
    return {
      cap,
      valueCurrent: vc,
      valueProforma: vp,
      ltvCurrent: vc > 0 ? totalDebt / vc : null,
      ltvProforma: vp > 0 ? totalDebt / vp : null,
    };
  });

  return {
    current,
    proforma,
    subjectSf,
    subjectUnits,
    mixRent,
    grossRentFromMix,
    effectiveGrossRent,
    typeStats,
    propertyStats,
    salesCompValue,
    compWeightedCap,
    marketRent,
    valueCurrent,
    valueProforma,
    value,
    valueBasisLabel: BASIS_LABELS[uw.valueBasis],
    loan,
    attachLtv: pct(senior, value),
    detachLtv: pct(totalDebt, value),
    stabilizedLtv: pct(totalDebt, stabilizedBase),
    valuePsf: subjectSf > 0 ? value / subjectSf : 0,
    loanPsf: subjectSf > 0 ? loan / subjectSf : 0,
    debtYieldCurrent: totalDebt > 0 ? current.noi / totalDebt : null,
    debtYieldProforma: totalDebt > 0 ? proforma.noi / totalDebt : null,
    seniorInterest,
    schedule,
    years,
    firstYearDebtService,
    dscrCurrent: totalDs > 0 ? current.noi / totalDs : null,
    dscrProforma: totalDs > 0 ? proforma.noi / totalDs : null,
    origFee,
    exitFee,
    interestReserve,
    usesTotal,
    usesBalance: Math.abs(loan - usesTotal) < 0.5 ? 0 : loan - usesTotal,
    totalInterest,
    balloon,
    netFunding,
    irrMonthly,
    yieldEffective: irrMonthly == null ? null : Math.pow(1 + irrMonthly, 12) - 1,
    yieldNominal: irrMonthly == null ? null : irrMonthly * 12,
    moic,
    totalProfit,
    sensitivity,
  };
}
