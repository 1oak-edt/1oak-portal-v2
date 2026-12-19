// Connects the demo's deals to the ported deal-record tabs, which work on the live portal's Lead shape.
// The demo's Deal stays the record of truth for everything both share; fields only the full record has (sponsors, use of
// proceeds, additional addresses, sale history, year built...) live here. Also generates each deal's example underwriting.
import type { Deal } from "../data/model";
import type { Lead, NewLeadInput, PropertyAddress, UseOfProceedsItem } from "./types";
import { PALMARA_EXTRAS, PALMARA_ID, PALMARA_UW } from "../data/palmara";
import { calcPnL, emptyPnL, newMixRow, rowAnnualRent, type AssetMixRow, type PnL, type RentComp, type SaleComp, type SubmarketStat, type Underwriting, type UseRow } from "./utils/underwriting";

// ---------------------------------------------------------------- deterministic example data
function rng(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}
const round = (n: number, to: number) => Math.round(n / to) * to;
const iso = (daysAgo: number) => new Date(Date.now() - daysAgo * 86400000).toISOString().slice(0, 10);
let n = 0;
const id = () => `x${(n++).toString(36)}`;

const SPONSORS = ["Marcus Reyes", "Alan Whitcomb", "Nina Castellanos", "Peter Albrecht", "Tasha Greer", "Victor Lam", "Imogen Hart", "Javier Ortega", "Sam Whitaker", "Gail Brennan", "Dana Kowalski", "Omar Haddad", "Leah Brandt", "Curtis Bell"];
const STREETS = ["Main St", "Camelback Rd", "Broadway", "Oak Ave", "Central Ave", "Commerce Dr", "Market St", "Elm St", "Park Blvd", "Washington St", "Industrial Way", "Mill Rd", "Ridge Pkwy", "Lake Dr", "Highland Ave", "Union St"];

// Per asset class: how the subject is broken down, and the market's rent and pricing
const PROFILE: Record<string, { psf: number; rentPsf: number; cap: number; rows: { sub: string; share: number; sf: number; type?: string }[] }> = {
  Multifamily: { psf: 0, rentPsf: 0, cap: 6.25, rows: [{ sub: "1 Bed / 1 Bath", share: 0.5, sf: 720 }, { sub: "2 Bed / 2 Bath", share: 0.4, sf: 1010 }, { sub: "3 Bed / 2 Bath", share: 0.1, sf: 1240 }] },
  Office: { psf: 205, rentPsf: 27, cap: 8.25, rows: [{ sub: "Traditional", share: 0.6, sf: 0 }, { sub: "Medical", share: 0.25, sf: 0 }, { sub: "Executive", share: 0.15, sf: 0 }] },
  Retail: { psf: 235, rentPsf: 24, cap: 7.5, rows: [{ sub: "Anchor", share: 0.45, sf: 0 }, { sub: "Inline / Shop", share: 0.4, sf: 0 }, { sub: "Pad / Outparcel", share: 0.15, sf: 0 }] },
  Industrial: { psf: 118, rentPsf: 11.5, cap: 6.75, rows: [{ sub: "Warehouse", share: 0.55, sf: 0 }, { sub: "Flex", share: 0.35, sf: 0 }, { sub: "Office", share: 0.1, sf: 0 }] },
  Hospitality: { psf: 175, rentPsf: 0, cap: 8.75, rows: [{ sub: "Standard Room", share: 0.75, sf: 360 }, { sub: "Suite", share: 0.25, sf: 520 }] },
  "Self-Storage": { psf: 92, rentPsf: 14, cap: 6.5, rows: [{ sub: "Climate-Controlled", share: 0.5, sf: 0 }, { sub: "Drive-Up", share: 0.4, sf: 0 }, { sub: "Vehicle / RV / Boat (Covered)", share: 0.1, sf: 0 }] },
  // Mixed-use is broken down by its real asset types, so its comps split Multifamily (by unit type) vs Retail vs Office
  "Mixed-Use": { psf: 215, rentPsf: 26, cap: 7, rows: [{ type: "Multifamily", sub: "1 Bed / 1 Bath", share: 0.35, sf: 700 }, { type: "Multifamily", sub: "2 Bed / 2 Bath", share: 0.25, sf: 1000 }, { type: "Retail", sub: "Inline / Shop", share: 0.3, sf: 0 }, { type: "Office", sub: "Traditional", share: 0.1, sf: 0 }] },
  "Single-Family / SFR": { psf: 0, rentPsf: 0, cap: 6.5, rows: [{ sub: "", share: 1, sf: 1480 }] },
};

const EXPENSE_SPLIT: [keyof PnL, number][] = [["taxes", 0.3], ["insurance", 0.14], ["utilities", 0.12], ["repairs", 0.12], ["suppliesMaterials", 0.03], ["turnover", 0.04], ["contractServices", 0.07], ["payroll", 0.1], ["marketing", 0.03], ["ga", 0.04], ["legalFees", 0.01]];

export function exampleUnderwriting(deal: Deal, extras: LeadExtras): Partial<Underwriting> {
  // The one deal copied from the live portal opens with its real underwriting
  if (deal.id === PALMARA_ID) return structuredClone(PALMARA_UW);
  const r = rng(deal.id);
  const jitter = (spread: number) => 1 + (r() - 0.5) * 2 * spread;
  const value = deal.value || deal.purchase_price || deal.loan_amount / 0.65;
  const prof = PROFILE[deal.asset_class];
  const land = !prof;
  const mix: AssetMixRow[] = [];
  const reno = (extras.use_of_proceeds.find((u) => u.category === "Renovation" || u.category === "Construction")?.amount ?? 0) > 0;
  const upside = reno || deal.loan_type === "Bridge" ? 1.12 + r() * 0.08 : 1.04 + r() * 0.04;
  const cap = prof ? prof.cap + (r() - 0.5) * 0.5 : 0;
  let gprCurrent = 0;

  if (!land) {
    // Size the rent roll so in-place NOI supports the as-is value at the market cap rate
    const noi = value * (cap / 100);
    const expenseRatio = deal.asset_class === "Industrial" ? 0.22 : deal.asset_class === "Hospitality" ? 0.62 : deal.asset_class === "Multifamily" ? 0.42 : 0.35;
    gprCurrent = noi / (1 - expenseRatio) / 0.94;
    const totalSf = prof.psf > 0 ? round(value / prof.psf, 100) : 0;
    const totalUnits = deal.asset_class === "Multifamily" ? Math.max(8, round(value / 118000, 1)) : deal.asset_class === "Single-Family / SFR" ? 38 : deal.asset_class === "Hospitality" ? Math.max(40, round(value / 95000, 1)) : 0;
    // Larger units rent for more: weight each row's share of the rent by its unit size
    // Larger apartments rent for more; in a mixed-use building commercial space is weighted by its share alone
  const weightOf = (x: { share: number; sf: number; type?: string }) => x.share * (deal.asset_class === "Mixed-Use" ? (x.type === "Multifamily" && x.sf ? x.sf / 850 : 1) : x.sf || 1);
  const weightTotal = prof.rows.reduce((a, x) => a + weightOf(x), 0);
    for (const row of prof.rows) {
      const m = newMixRow(row.type ?? deal.asset_class);
      if (row.sub) m.subtype = row.sub;
      const rentShare = gprCurrent * (weightOf(row) / weightTotal);
      if (row.type === "Multifamily" && !totalUnits) {
        // Apartments inside a mixed-use building
        m.units = Math.max(4, round((value * row.share) / 140000, 1));
        m.sf = row.sf;
      } else if (totalUnits) {
        m.units = Math.max(1, Math.round(totalUnits * row.share));
        m.sf = row.sf;
      } else {
        // Commercial space: one line per suite group, SF per suite
        m.units = deal.asset_class === "Industrial" ? 1 + Math.floor(r() * 3) : 2 + Math.floor(r() * 6);
        m.sf = round((totalSf * row.share) / m.units, 50);
      }
      m.currentRent = round(rentShare / 12 / m.units, 5);
      m.proformaRent = round(m.currentRent * upside, 5);
      m.leaseStart = iso(400 + Math.floor(r() * 900));
      m.leaseEnd = new Date(Date.now() + (200 + Math.floor(r() * 1400)) * 86400000).toISOString().slice(0, 10);
      m.description = totalUnits || row.type === "Multifamily" ? `${m.units} units, ${Math.round(r() * 6 + 92)}% occupied` : `${m.units} suites`;
      mix.push(m);
    }
  } else {
    const m = newMixRow(deal.asset_class);
    m.sf = round((value / 7.5) / 1, 1000);
    m.description = `${(m.sf / 43560).toFixed(1)} acres, entitled`;
    mix.push(m);
  }

  const pnl = (gpr: number, vacancy: number, opexTotal?: number): PnL => {
    const p = emptyPnL();
    if (land) return { ...p, vacancyPct: 0, mgmtFeePct: 0, taxes: round(value * 0.011, 100), insurance: round(value * 0.002, 100) };
    p.grossRent = 0; // driven by the asset mix
    p.reimbursements = ["Retail", "Industrial", "Office"].includes(deal.asset_class) ? round(gpr * 0.12, 100) : 0;
    p.otherIncome = round(gpr * (deal.asset_class === "Multifamily" ? 0.045 : 0.015), 100);
    p.vacancyPct = vacancy;
    p.otherLossPct = deal.asset_class === "Multifamily" ? 1.5 : 0;
    p.mgmtFeePct = deal.asset_class === "Hospitality" ? 4 : 3;
    const opex = opexTotal ?? gpr * (deal.asset_class === "Industrial" ? 0.2 : deal.asset_class === "Hospitality" ? 0.55 : deal.asset_class === "Multifamily" ? 0.36 : 0.3);
    // Vary each line a little, then scale them back so they add up to the intended total
    const raw = EXPENSE_SPLIT.map(([k, share]) => [k, opex * share * jitter(0.15)] as const);
    const rawTotal = raw.reduce((a, [, v]) => a + v, 0) || 1;
    for (const [k, v] of raw) (p as unknown as Record<string, number>)[k] = round((v * opex) / rawTotal, 100);
    p.reserves = round((mix.reduce((a, m) => a + m.units, 0) || 1) * (deal.asset_class === "Multifamily" ? 300 : 0) + gpr * 0.01, 100);
    return p;
  };

  // Comps around the property
  const lat = deal.lat ?? 33.45;
  const lng = deal.lng ?? -112.07;
  const near = () => ({ lat: lat + (r() - 0.5) * 0.06, lon: lng + (r() - 0.5) * 0.07 });
  const addr = () => `${100 + Math.floor(r() * 9800)} ${STREETS[Math.floor(r() * STREETS.length)]}, ${deal.city}, ${deal.state}`;
  const subjectSf = mix.reduce((a, m) => a + m.sf * m.units, 0);
  const valuePsf = subjectSf > 0 ? value / subjectSf : 100;
  const saleComps: SaleComp[] = Array.from({ length: deal.asset_class === "Mixed-Use" ? 6 : 5 }, (_, i) => {
    const sf = round(subjectSf * (0.6 + r() * 0.9), 100) || 20000;
    const sold = i < 4;
    // A mixed-use deal is comped against each of its asset types: whole mixed-use buildings, apartment buildings and retail
    const type = deal.asset_class === "Mixed-Use" ? (["Mixed-Use", "Multifamily", "Retail", "Multifamily", "Mixed-Use", "Retail"][i] ?? "Mixed-Use") : deal.asset_class;
    const units = type === "Multifamily" ? Math.max(8, Math.round(sf / 850)) : undefined;
    const typeAdj = type === "Retail" ? 1.08 : type === "Multifamily" ? 0.95 : 1;
    return {
      id: id(), address: addr(), type, saleDate: sold ? iso(30 + Math.floor(r() * 500)) : "", price: round(sf * valuePsf * typeAdj * jitter(0.14), 5000), sf,
      capRate: land ? 0 : Math.round((cap + (r() - 0.5) * 0.9) * 100) / 100, include: i !== 4 || deal.asset_class === "Mixed-Use" || r() > 0.5, status: sold ? "Sold" : "For Sale", daysOnMarket: Math.floor(20 + r() * 180),
      yearBuilt: 1972 + Math.floor(r() * 48), ...(units ? { units } : {}), ...near(), note: i === 0 ? "Closest comp by vintage and size" : "",
    };
  });
  const rentComps: RentComp[] = land ? [] : prof.rows.flatMap((row, j) => Array.from({ length: j === 0 ? 3 : 2 }, (): RentComp => {
    const m = mix[j];
    const psfYr = m.sf > 0 ? (m.currentRent * 12 * upside * jitter(0.08)) / m.sf : 0;
    const sf = m.sf > 0 ? round(m.sf * jitter(0.15), 10) : 1000;
    return {
      id: id(), address: addr(), type: m.type, ...(row.sub ? { subtype: row.sub } : {}), sf, rentPsf: Math.round(psfYr * 100) / 100, leaseType: ["Retail", "Industrial"].includes(m.type) ? "NNN" : m.type === "Office" ? "Full Service / Gross" : "Modified Gross",
      include: true, status: r() > 0.3 ? "Leased" : "For Lease", daysOnMarket: Math.floor(10 + r() * 120), leaseDate: iso(20 + Math.floor(r() * 300)), ...near(),
    };
  }));

  // Debt and uses, sized so sources and uses balance
  const ltv = Math.round((deal.loan_amount / value) * 1000) / 10;
  const reserveMonths = deal.loan_type === "Construction" ? 12 : deal.loan_type === "Bridge" || reno ? 6 : 0;
  const monthlyInterest = deal.loan_amount * (deal.rate / 100 / 12) * (365 / 360);
  const origFee = deal.loan_amount * (deal.points / 100);
  const reserve = monthlyInterest * Math.min(reserveMonths, deal.term_months);
  const closing = round(deal.loan_amount * 0.015, 1000);
  const renovation = extras.use_of_proceeds.filter((u) => u.category === "Renovation" || u.category === "Construction").reduce((a, u) => a + u.amount, 0);
  const remainder = Math.max(0, deal.loan_amount - origFee - reserve - closing - renovation);
  const uses: UseRow[] = [
    { id: id(), label: deal.loan_type === "Refinance" || deal.loan_type === "Bridge" && !deal.purchase_price ? "Lien Takeout" : "Acquisition (loan share of price)", amount: Math.round(remainder) },
    { id: id(), label: "Closing Costs", amount: closing },
    { id: id(), label: deal.loan_type === "Construction" ? "Hard & soft costs" : "Renovation / CapEx", amount: renovation },
  ];

  // Operating statements. Expenses are set so in-place NOI supports the deal's value at the market cap rate, so the
  // underwriting agrees with the value on the deal (as a real underwriting would before any adjustments).
  const vacancyCur = land ? 0 : Math.round((5 + r() * 4) * 10) / 10;
  let opexCur: number | undefined;
  if (!land) {
    const probe = pnl(gprCurrent, vacancyCur, 0);
    const noiBeforeOpex = calcPnL({ ...probe, grossRent: mix.reduce((a, m) => a + rowAnnualRent(m, "current"), 0) }).noi;
    opexCur = Math.max(noiBeforeOpex * 0.15, noiBeforeOpex - value * (cap / 100));
  }
  const current = pnl(gprCurrent, vacancyCur, opexCur);
  const proforma = pnl(gprCurrent * upside, land ? 0 : 5, opexCur != null ? opexCur * 1.03 : undefined);

  const submarkets: SubmarketStat[] = land ? [] : [{
    id: id(), name: `${deal.city} ${deal.asset_class === "Multifamily" ? "Central" : deal.asset_class}`, assetType: deal.asset_class, period: "Q3 2026",
    inventory: round(subjectSf * (60 + r() * 120), 1000), vacancyPct: Math.round((4 + r() * 8) * 10) / 10, askingRentPsf: rentComps.length ? Math.round((rentComps.reduce((a, c) => a + c.rentPsf, 0) / rentComps.length) * 100) / 100 : 0,
    rentGrowthPct: Math.round((r() * 5 - 1) * 10) / 10, capRatePct: Math.round(cap * 100) / 100, salePsf: Math.round(valuePsf * jitter(0.08)), netAbsorption: round(subjectSf * (r() * 4 - 1), 1000), underConstruction: round(subjectSf * r() * 6, 1000), note: "CoStar submarket report",
  }];

  return {
    version: 1,
    mix,
    saleComps,
    rentComps,
    current,
    proforma,
    capRateCurrent: land ? 7 : Math.round(cap * 100) / 100,
    capRateProforma: land ? 6.5 : Math.round((cap - 0.25) * 100) / 100,
    valueBasis: land ? "manual" : "current",
    manualValue: value,
    ltv,
    seniorDebt: 0,
    seniorRate: 7,
    rate: deal.rate,
    termMonths: deal.term_months,
    interestOnly: true,
    amortYears: 30,
    dayCount: "Actual/360",
    originationPct: deal.points,
    exitPct: deal.loan_type === "Construction" ? 1 : 0.5,
    interestReserveMonths: reserveMonths,
    uses,
    pnlNotes: [
      { id: id(), author: deal.assigned_to, body: land ? "Land: valued off the contract price and the two closed tract sales; no income." : `T-12 and rent roll tie out. Pro forma assumes ${Math.round((upside - 1) * 100)}% rent lift on renewals${reno ? " after the renovation" : ""}.`, created_at: new Date(Date.now() - 4 * 86400000).toISOString() },
    ],
    submarkets,
  };
}

// ---------------------------------------------------------------- the full record's own fields
export type LeadExtras = Pick<Lead, "equity_contribution" | "last_sale_date" | "last_sale_price" | "sponsor_names" | "use_of_proceeds" | "notes" | "exec_summary_filename" | "exec_summary_uploaded_at"> & {
  additional_addresses: PropertyAddress[];
  year_built: number | null;
  year_renovated: number | null;
  important: boolean;
  updated_at: string;
};

const extras = new Map<string, LeadExtras>();

function exampleExtras(deal: Deal): LeadExtras {
  const r = rng(`${deal.id}-x`);
  const price = deal.purchase_price;
  const uses: UseOfProceedsItem[] = [];
  if (deal.loan_type === "Refinance" || (deal.loan_type === "Bridge" && !price)) uses.push({ category: "Lien Pay-Off", amount: round(deal.loan_amount * 0.78, 10000) });
  if (deal.loan_type === "Construction") uses.push({ category: "Construction", amount: round(deal.loan_amount * 0.45, 10000) });
  else if (r() > 0.45 && deal.asset_class !== "Land") uses.push({ category: "Renovation", amount: round(deal.loan_amount * (0.06 + r() * 0.1), 5000) });
  if (deal.loan_type !== "Acquisition") uses.push({ category: "Interest Reserve", amount: round(deal.loan_amount * deal.rate / 100 / 2, 5000) });
  uses.push({ category: "Broker Fees", amount: round(deal.loan_amount * 0.01, 1000) });
  const s1 = SPONSORS[Math.floor(r() * SPONSORS.length)];
  const s2 = SPONSORS[Math.floor(r() * SPONSORS.length)];
  return {
    equity_contribution: price ? round(price - deal.loan_amount + deal.loan_amount * 0.02, 10000) : null,
    last_sale_date: price ? null : iso(900 + Math.floor(r() * 2000)),
    last_sale_price: price ? null : round((deal.value || deal.loan_amount) * (0.55 + r() * 0.25), 25000),
    sponsor_names: s1 === s2 ? [s1] : [s1, s2],
    use_of_proceeds: uses,
    notes: null,
    exec_summary_filename: deal.summary ? `${deal.borrower.split(" ")[0]} executive summary.pdf` : null,
    exec_summary_uploaded_at: deal.summary ? deal.created_at : null,
    additional_addresses: [],
    year_built: deal.asset_class === "Land" ? null : 1968 + Math.floor(r() * 52),
    year_renovated: deal.asset_class === "Land" || r() > 0.5 ? null : 2010 + Math.floor(r() * 14),
    important: r() > 0.8,
    updated_at: deal.stage_changed_at,
  };
}

// Fields an affiliate's package supplied for a deal, applied over the example fields when the record is first built
const carried = new Map<string, Partial<LeadExtras>>();
export function carryIntoDeal(dealId: string, patch: Partial<LeadExtras>) {
  const clean = Object.fromEntries(Object.entries(patch).filter(([, v]) => v != null && !(Array.isArray(v) && v.length === 0))) as Partial<LeadExtras>;
  carried.set(dealId, { ...carried.get(dealId), ...clean });
  const x = extras.get(dealId);
  if (x) extras.set(dealId, { ...x, ...clean });
}

export function extrasFor(deal: Deal): LeadExtras {
  let x = extras.get(deal.id);
  if (!x) {
    x = { ...(deal.id === PALMARA_ID ? structuredClone(PALMARA_EXTRAS) : exampleExtras(deal)), ...carried.get(deal.id) };
    extras.set(deal.id, x);
  }
  return x;
}

export const isImportant = (deal: Deal) => extrasFor(deal).important;
export function setImportant(deal: Deal, on: boolean) {
  extras.set(deal.id, { ...extrasFor(deal), important: on });
}

export function toLead(deal: Deal): Lead {
  const x = extrasFor(deal);
  return {
    id: deal.id,
    borrower_name: deal.borrower,
    contact_name: deal.contact_name || null,
    contact_email: deal.contact_email || null,
    contact_phone: deal.contact_phone || null,
    property_address: deal.property || null,
    city: deal.city || null,
    state: deal.state || null,
    additional_addresses: x.additional_addresses,
    asset_class: deal.asset_class,
    loan_type: deal.loan_type,
    loan_amount: deal.loan_amount,
    purchase_price: deal.purchase_price,
    equity_contribution: x.equity_contribution,
    last_sale_date: x.last_sale_date,
    last_sale_price: x.last_sale_price,
    year_built: x.year_built,
    year_renovated: x.year_renovated,
    interest_rate: deal.rate,
    term_months: deal.term_months,
    exit_strategy: deal.exit_strategy || null,
    sponsor_names: x.sponsor_names,
    use_of_proceeds: x.use_of_proceeds,
    latitude: deal.lat,
    longitude: deal.lng,
    exec_summary_filename: x.exec_summary_filename,
    exec_summary_overview: deal.summary || null,
    exec_summary_highlights: deal.highlights,
    exec_summary_uploaded_at: x.exec_summary_uploaded_at,
    stage: deal.stage as Lead["stage"],
    prior_stage: deal.prior_stage as Lead["prior_stage"],
    lost_reason: deal.lost_reason,
    source: deal.source || null,
    assigned_to: deal.assigned_to || null,
    expected_close_date: deal.expected_close,
    notes: x.notes,
    sort_order: null,
    important: deal.important,
    idle: deal.idle,
    created_at: deal.created_at,
    updated_at: x.updated_at,
    stage_changed_at: deal.stage_changed_at,
  };
}

// Applies an edit from the full record: shared fields go to the demo's deal, the rest stay here. Returns the merged record.
export function applyLeadPatch(deal: Deal, patch: Partial<NewLeadInput>, updateDeal: (id: string, p: Partial<Deal>) => void): Lead {
  const d: Partial<Deal> = {};
  const map: [keyof NewLeadInput, keyof Deal, (v: unknown) => unknown][] = [
    ["borrower_name", "borrower", (v) => v ?? ""],
    ["contact_name", "contact_name", (v) => v ?? ""],
    ["contact_email", "contact_email", (v) => v ?? ""],
    ["contact_phone", "contact_phone", (v) => v ?? ""],
    ["property_address", "property", (v) => v ?? ""],
    ["city", "city", (v) => v ?? ""],
    ["state", "state", (v) => v ?? ""],
    ["asset_class", "asset_class", (v) => v],
    ["loan_type", "loan_type", (v) => v],
    ["loan_amount", "loan_amount", (v) => Number(v) || 0],
    ["purchase_price", "purchase_price", (v) => (v == null ? null : Number(v))],
    ["interest_rate", "rate", (v) => (v == null ? deal.rate : Number(v))],
    ["term_months", "term_months", (v) => (v == null ? deal.term_months : Number(v))],
    ["exit_strategy", "exit_strategy", (v) => v ?? ""],
    ["source", "source", (v) => v ?? ""],
    ["assigned_to", "assigned_to", (v) => v ?? ""],
    ["expected_close_date", "expected_close", (v) => v ?? null],
    ["latitude", "lat", (v) => v ?? null],
    ["longitude", "lng", (v) => v ?? null],
  ];
  for (const [k, dk, conv] of map) if (k in patch) (d as Record<string, unknown>)[dk] = conv(patch[k]);
  const x = { ...extrasFor(deal) };
  const own: (keyof LeadExtras & keyof NewLeadInput)[] = ["equity_contribution", "last_sale_date", "last_sale_price", "sponsor_names", "use_of_proceeds", "notes", "additional_addresses", "year_built", "year_renovated"];
  for (const k of own) if (k in patch) (x as Record<string, unknown>)[k] = patch[k] ?? (k === "sponsor_names" || k === "use_of_proceeds" || k === "additional_addresses" ? [] : null);
  x.updated_at = new Date().toISOString();
  extras.set(deal.id, x);
  if (Object.keys(d).length) updateDeal(deal.id, d);
  return toLead({ ...deal, ...d });
}
