import { TEAM } from "../../data/model";
import type { Lead } from "../types";
import { formatMoney, formatPct, parseNum } from "./termSheet";
import { computeUnderwriting, normalizeUnderwriting, type Underwriting } from "./underwriting";

// ---- loan structures ----------------------------------------------------------------------------

export type Family = "acquisition" | "bridge" | "refinance" | "construction";

export interface StructureDef {
  id: string;
  label: string;
  family: Family;
  // Which kinds of transaction this is: drives the default line items and the suggested checklist.
  purchase: boolean;
  refi: boolean;
  rehab: boolean;
  ground: boolean;
}

const s = (
  id: string,
  label: string,
  family: Family,
  flags: Partial<Pick<StructureDef, "purchase" | "refi" | "rehab" | "ground">>
): StructureDef => ({ id, label, family, purchase: false, refi: false, rehab: false, ground: false, ...flags });

export const STRUCTURES: StructureDef[] = [
  s("acquisition", "Acquisition", "acquisition", { purchase: true }),
  s("acquisitionRehab", "Acquisition + Rehab", "acquisition", { purchase: true, rehab: true }),
  s("bridge", "Bridge", "bridge", { purchase: true }),
  s("bridgeRehab", "Bridge + Rehab", "bridge", { purchase: true, rehab: true }),
  s("refiRateTerm", "Refinance (Rate / Term)", "refinance", { refi: true }),
  s("refiCashOut", "Refinance (Cash-Out)", "refinance", { refi: true }),
  s("groundUp", "Construction (Ground-Up)", "construction", { rehab: true, ground: true }),
  s("heavyRehab", "Construction (Renovation / Heavy Rehab)", "construction", { rehab: true }),
];

export const structureById = (id: string): StructureDef => STRUCTURES.find((x) => x.id === id) ?? STRUCTURES[0];

const FAMILY_WORD: Record<Family, string> = {
  acquisition: "acquisition",
  bridge: "bridge",
  refinance: "refinance",
  construction: "construction",
};

const FAMILY_TAG: Record<Family, string> = {
  acquisition: "Acquisition",
  bridge: "Bridge",
  refinance: "Refinance",
  construction: "Construction",
};

export const quoteTagline = (structure: StructureDef) => `Private Credit · Commercial Real Estate · ${FAMILY_TAG[structure.family]}`;

// Best starting structure for a deal, from its loan type and whether its use of proceeds includes work.
export function suggestStructure(lead: Lead): string {
  const hasWork = (lead.use_of_proceeds ?? []).some(
    (u) => u.amount > 0 && (u.category === "Renovation" || u.category === "Construction")
  );
  switch (lead.loan_type) {
    case "Acquisition":
      return hasWork ? "acquisitionRehab" : "acquisition";
    case "Bridge":
      return hasWork ? "bridgeRehab" : "bridge";
    case "Refinance":
      return "refiRateTerm";
    case "Construction":
      return "groundUp";
    default:
      return "bridge";
  }
}

// ---- fields ---------------------------------------------------------------------------------------

export type FieldKind = "text" | "money" | "pct" | "int" | "num" | "date" | "select";

export interface FieldDef {
  label: string;
  kind: FieldKind;
  placeholder: string;
  options?: string[];
  // Optional fields never count as "still blank".
  optional?: boolean;
  // Calculated from the other fields until someone types over it.
  derive?: (get: (key: string) => number | null, structure: StructureDef) => number | null;
}

const f = (label: string, kind: FieldKind, placeholder: string, extra: Partial<FieldDef> = {}): FieldDef => ({
  label,
  kind,
  placeholder,
  ...extra,
});

const ratio = (num: number | null, den: number | null) => (num && den && den > 0 ? (num / den) * 100 : null);

export const INTEREST_PAYMENTS = [
  "interest only, paid monthly",
  "interest only, funded from the interest reserve",
  "interest accrued, paid at payoff",
  "amortizing, paid monthly",
];

export const RECOURSE_OPTIONS = ["Full recourse", "Non-recourse with standard carve-outs", "Limited recourse"];

export const FIELDS = {
  property: f("Property", "text", "Property address"),
  quoteDate: f("Quote date", "date", "Date"),
  quoteNo: f("Quote number", "text", "Quote no."),
  from: f("From", "text", "Name, title"),
  providedTo: f("Provided to", "text", "Name, company"),

  ratePct: f("Interest rate", "pct", "Rate"),
  interestPayment: f("Interest payment", "select", "Payment", { options: INTEREST_PAYMENTS }),
  termMin: f("Term (months)", "int", "#"),
  termMax: f("Term, maximum (months)", "int", "#", { optional: true }),
  loanAmount: f("Loan amount", "money", "Loan amount"),
  purchasePrice: f("Purchase price", "money", "Purchase price"),
  totalCost: f("Total project cost", "money", "Total cost", {
    derive: (get, st) => (st.family === "construction" ? null : sumPositive(get("purchasePrice"), get("budgetAmount"))),
  }),
  asIsValue: f("As-is value", "money", "As-is value"),
  ltvPct: f("LTV", "pct", "LTV", { derive: (get) => ratio(get("loanAmount"), get("asIsValue")) }),
  ltcPct: f("LTC", "pct", "LTC", { derive: (get) => ratio(get("loanAmount"), get("totalCost")) }),
  arvValue: f("As-completed value (ARV)", "money", "ARV"),
  ltarvPct: f("LTARV", "pct", "LTARV", { derive: (get) => ratio(get("loanAmount"), get("arvValue")) }),
  payoffAmount: f("Existing debt to be paid off", "money", "Payoff amount"),
  cashOutAmount: f("Cash-out to borrower", "money", "Cash-out"),
  equityAmount: f("Borrower equity", "money", "Equity", {
    derive: (get) => {
      const cost = get("totalCost") ?? get("purchasePrice");
      const loan = get("loanAmount");
      return cost && loan && cost > loan ? cost - loan : null;
    },
  }),
  budgetAmount: f("Construction / rehab budget", "money", "Budget"),
  holdbackAmount: f("Holdback", "money", "Holdback"),
  initialAdvance: f("Initial advance", "money", "Initial advance", {
    derive: (get) => {
      const loan = get("loanAmount");
      const hold = get("holdbackAmount");
      return loan && hold && loan > hold ? loan - hold : null;
    },
  }),
  drawFee: f("Draw fee", "money", "Fee per draw"),
  reserveAmount: f("Interest reserve", "money", "Reserve"),
  reserveMonths: f("Interest reserve (months)", "int", "#"),
  constructionMonths: f("Construction period (months)", "int", "#"),
  deposit: f("Expense deposit", "money", "Deposit"),
  originationPct: f("Origination fee", "pct", "%"),
  exitPct: f("Exit fee", "pct", "%"),
  extCount: f("Number of extension options", "int", "#"),
  extMonths: f("Extension length (months)", "int", "#"),
  extFeePct: f("Extension fee", "pct", "%"),
  minInterestMonths: f("Minimum interest (months)", "int", "#"),
  prepayText: f("Prepayment terms", "text", "e.g. open after the minimum interest period"),
  recourse: f("Recourse", "select", "Recourse", { options: RECOURSE_OPTIONS }),
  dscrMin: f("Minimum DSCR", "num", "1.25"),
  debtYieldMin: f("Minimum debt yield", "pct", "%"),
  exitStrategy: f("Exit strategy", "text", "e.g. sale or refinance at stabilization"),
  closeDays: f("Estimated closing (days)", "int", "#"),
} satisfies Record<string, FieldDef>;

export type FieldKey = keyof typeof FIELDS;

function sumPositive(...nums: (number | null)[]): number | null {
  const present = nums.filter((n): n is number => n !== null && n > 0);
  return present.length ? present.reduce((a, b) => a + b, 0) : null;
}

// ---- line items -----------------------------------------------------------------------------------

// A line item's wording: text, inline fields, and a few computed phrases.
export type ComputedKey = "loanWord" | "termTo" | "extOption" | "extEach" | "purchaseClause";
export type Part = string | { f: FieldKey } | { c: ComputedKey };

export interface TermDef {
  id: string;
  label: string;
  // Short description shown in the "add a line item" picker.
  hint: string;
  parts: (structure: StructureDef) => Part[];
  defaultFor: (structure: StructureDef) => boolean;
}

const f_ = (key: FieldKey): Part => ({ f: key });

export const TERMS: TermDef[] = [
  {
    id: "rate",
    label: "Interest rate",
    hint: "Rate and how interest is paid",
    parts: () => [f_("ratePct"), ", ", f_("interestPayment")],
    defaultFor: () => true,
  },
  {
    id: "term",
    label: "Term",
    hint: "Loan term, or a min–max range in months",
    parts: () => [f_("termMin"), { c: "termTo" }, " month ", { c: "loanWord" }, " loan"],
    defaultFor: () => true,
  },
  {
    id: "loanAmount",
    label: "Loan amount",
    hint: "Total loan, with the purchase price or project cost it funds",
    parts: (st) => {
      if (st.family === "refinance") return [f_("loanAmount"), " to refinance the existing debt"];
      if (st.family === "construction") return [f_("loanAmount"), " toward a ", f_("totalCost"), " total project cost"];
      return [f_("loanAmount"), { c: "purchaseClause" }];
    },
    defaultFor: () => true,
  },
  {
    id: "ltv",
    label: "LTV",
    hint: "Loan to as-is value",
    parts: () => [f_("ltvPct"), " against an as-is value of ", f_("asIsValue")],
    defaultFor: (st) => st.id !== "groundUp",
  },
  {
    id: "ltc",
    label: "LTC",
    hint: "Loan to total project cost",
    parts: () => [f_("ltcPct"), " of the total project cost of ", f_("totalCost")],
    defaultFor: (st) => st.rehab,
  },
  {
    id: "ltarv",
    label: "Max LTARV",
    hint: "Loan to as-completed (after-repair) value",
    parts: () => [f_("ltarvPct"), " against an as-completed value of ", f_("arvValue")],
    defaultFor: (st) => st.rehab,
  },
  {
    id: "payoff",
    label: "Existing debt payoff",
    hint: "Debt being paid off at closing",
    parts: () => [f_("payoffAmount"), " of existing debt paid off at closing"],
    defaultFor: (st) => st.refi,
  },
  {
    id: "cashOut",
    label: "Cash-out proceeds",
    hint: "Net proceeds to the borrower after payoff and costs",
    parts: () => [f_("cashOutAmount"), " net proceeds to the borrower after payoff and closing costs"],
    defaultFor: (st) => st.id === "refiCashOut",
  },
  {
    id: "equity",
    label: "Borrower equity",
    hint: "Cash the borrower contributes",
    parts: () => [f_("equityAmount"), " of borrower cash equity required at closing"],
    defaultFor: (st) => st.family === "acquisition" || st.ground,
  },
  {
    id: "budget",
    label: "Rehab / construction budget",
    hint: "Total hard and soft cost budget",
    parts: () => [f_("budgetAmount"), " total budget, subject to lender-approved plans, scope and cost review"],
    defaultFor: (st) => st.rehab,
  },
  {
    id: "holdback",
    label: "Construction holdback",
    hint: "Portion of the loan funded in draws as work is completed",
    parts: () => [f_("holdbackAmount"), " held back at closing and released in draws against inspected, completed work"],
    defaultFor: (st) => st.rehab,
  },
  {
    id: "initialAdvance",
    label: "Initial advance",
    hint: "Amount funded at closing",
    parts: () => [f_("initialAdvance"), " funded at closing"],
    defaultFor: (st) => st.rehab,
  },
  {
    id: "drawFee",
    label: "Draw fee",
    hint: "Per-draw administration fee",
    parts: () => [f_("drawFee"), " per draw, plus third-party inspection costs"],
    defaultFor: (st) => st.rehab,
  },
  {
    id: "interestReserve",
    label: "Interest reserve",
    hint: "Interest funded from the loan",
    parts: () => [f_("reserveAmount"), " (", f_("reserveMonths"), " months of interest) funded from the loan"],
    defaultFor: (st) => st.family === "construction",
  },
  {
    id: "constructionPeriod",
    label: "Construction period",
    hint: "Months from closing to completion",
    parts: () => [f_("constructionMonths"), " months from closing to substantial completion"],
    defaultFor: (st) => st.family === "construction",
  },
  {
    id: "deposit",
    label: "Expense deposit",
    hint: "Deposit covering legal, title, appraisal and other costs",
    parts: () => [
      f_("deposit"),
      " (covering costs for legal, title, and appraisal, etc. — any unused amount will be refunded or applied toward the loan balance)",
    ],
    defaultFor: () => true,
  },
  {
    id: "origination",
    label: "Origination fee",
    hint: "Fee paid at closing",
    parts: () => [f_("originationPct"), " of the loan amount, paid at closing"],
    defaultFor: () => true,
  },
  {
    id: "exitFee",
    label: "Exit fee",
    hint: "Fee paid at payoff",
    parts: () => [f_("exitPct"), " of the loan amount, paid at payoff"],
    defaultFor: () => true,
  },
  {
    id: "extension",
    label: "Extension option",
    hint: "Extension options, length and fee",
    parts: () => [
      f_("extCount"),
      " extension ",
      { c: "extOption" },
      " ",
      f_("extMonths"),
      " months",
      { c: "extEach" },
      ", at a fee of ",
      f_("extFeePct"),
      " of the outstanding loan amount per extension, subject to no event of default",
    ],
    defaultFor: (st) => !st.refi,
  },
  {
    id: "minInterest",
    label: "Minimum interest",
    hint: "Minimum months of interest owed",
    parts: () => [f_("minInterestMonths"), " months of interest, regardless of when the loan is repaid"],
    defaultFor: () => false,
  },
  {
    id: "prepay",
    label: "Prepayment",
    hint: "Prepayment terms",
    parts: () => [f_("prepayText")],
    defaultFor: () => false,
  },
  {
    id: "recourse",
    label: "Recourse",
    hint: "Guaranty and recourse",
    parts: () => [f_("recourse")],
    defaultFor: () => false,
  },
  {
    id: "dscr",
    label: "Minimum DSCR",
    hint: "Debt service coverage test",
    parts: () => [f_("dscrMin"), "x minimum debt service coverage"],
    defaultFor: () => false,
  },
  {
    id: "debtYield",
    label: "Minimum debt yield",
    hint: "NOI to loan amount test",
    parts: () => [f_("debtYieldMin"), " minimum debt yield"],
    defaultFor: () => false,
  },
  {
    id: "exitStrategy",
    label: "Exit strategy",
    hint: "How the loan is expected to be repaid",
    parts: () => [f_("exitStrategy")],
    defaultFor: () => false,
  },
  {
    id: "closing",
    label: "Estimated closing",
    hint: "Days from deposit and signed term sheet",
    parts: () => ["Approximately ", f_("closeDays"), " days from receipt of the deposit and a signed Term Sheet"],
    defaultFor: () => false,
  },
];

export const termById = (id: string): TermDef | undefined => TERMS.find((t) => t.id === id);

export const defaultTermIds = (structure: StructureDef): string[] => TERMS.filter((t) => t.defaultFor(structure)).map((t) => t.id);

// ---- items needed before a term sheet --------------------------------------------------------------

type ItemTag = "all" | "purchase" | "refi" | "rehab" | "ground" | "income";

interface ItemDef {
  label: string;
  tag: ItemTag;
  // Part of the suggested starting set for any structure the tag applies to.
  core?: boolean;
}

const i = (label: string, tag: ItemTag = "all", core = false): ItemDef => ({ label, tag, core });

export const ITEM_GROUPS: { group: string; items: ItemDef[] }[] = [
  {
    group: "Borrower & sponsor",
    items: [
      i("Completed loan application", "all", true),
      i("Two forms of government-issued ID for each guarantor", "all", true),
      i("Personal financial statement (PFS) for each guarantor", "all", true),
      i("Schedule of real estate owned (REO)", "all", true),
      i("Last 3 months of bank statements (borrower and guarantors)", "all", true),
      i("Evidence of liquidity and source of funds", "all", true),
      i("Credit report authorization", "all", true),
      i("Sponsor résumé and track record", "all", true),
      i("Entity formation documents (operating agreement, articles, EIN letter)", "all", true),
      i("Entity ownership chart", "all", true),
      i("Last 2 years of personal tax returns (each guarantor)"),
      i("Last 2 years of entity tax returns"),
      i("Certificate of good standing"),
      i("Authorizing resolutions and evidence of signing authority"),
      i("Litigation, judgment and bankruptcy disclosure"),
      i("Contingent liabilities schedule"),
      i("KYC / OFAC / AML documentation"),
    ],
  },
  {
    group: "Property & operations",
    items: [
      i("Executed purchase and sale agreement and all amendments", "purchase", true),
      i("Evidence of earnest money deposit", "purchase"),
      i("Existing loan documents and payoff statement", "refi", true),
      i("Existing mortgage statement and payment history", "refi"),
      i("Current rent roll", "income", true),
      i("Trailing 12-month (T-12) operating statement", "income", true),
      i("Prior 2 years of operating statements", "income"),
      i("Leases and lease abstracts for major tenants", "income"),
      i("Tenant estoppels and SNDAs", "income"),
      i("Property management agreement", "income"),
      i("Service and vendor contracts schedule", "income"),
      i("Capital expenditure history and deferred maintenance list", "income"),
      i("Real estate tax bills"),
      i("Property photos"),
    ],
  },
  {
    group: "Construction & rehab",
    items: [
      i("Construction / rehab budget and sources and uses", "rehab", true),
      i("Executed general contractor agreement", "rehab", true),
      i("General contractor license, insurance and references", "rehab", true),
      i("Plans and specifications", "rehab", true),
      i("Building permits or evidence of permit status", "rehab", true),
      i("Construction schedule and draw schedule", "rehab", true),
      i("Builder’s risk insurance certificate", "rehab", true),
      i("Entitlements, site plan and zoning approvals", "ground", true),
      i("Contractor bids (minimum of three)", "rehab"),
      i("Payment and performance bonds, if required", "rehab"),
      i("Architect and engineer agreements", "ground"),
      i("Soft cost budget and development fee schedule", "ground"),
      i("Geotechnical report", "ground"),
      i("Utility availability letters", "ground"),
    ],
  },
  {
    group: "Third-party reports (lender-ordered, borrower-paid)",
    items: [
      i("Appraisal (as-is)", "all", true),
      i("Appraisal (as-completed / as-stabilized)", "rehab", true),
      i("Phase I Environmental Site Assessment", "all", true),
      i("Title commitment and pro forma policy", "all", true),
      i("Plan and cost review / construction consultant report", "rehab", true),
      i("Property condition report (PCR)"),
      i("ALTA / NSPS survey"),
      i("Zoning report or zoning compliance letter"),
      i("Flood zone determination"),
      i("Seismic (PML) report, where applicable"),
    ],
  },
  {
    group: "Underwriting & exit",
    items: [
      i("Business plan and exit strategy narrative", "all", true),
      i("Sources and uses statement", "all", true),
      i("Pro forma and underwriting model"),
      i("Market rent and sale comparable support"),
      i("Lease-up and stabilization schedule", "rehab"),
      i("Takeout or refinance commitment, or letter of interest"),
    ],
  },
  {
    group: "Insurance & legal",
    items: [
      i("Insurance binder or certificates (hazard, liability, flood) naming Lender", "all", true),
      i("Evidence of flood insurance, if in a flood zone"),
      i("Payoff letter and release documents", "refi"),
      i("Legal opinion of borrower’s counsel, if required"),
    ],
  },
];

function tagApplies(tag: ItemTag, st: StructureDef): boolean {
  switch (tag) {
    case "all":
      return true;
    case "purchase":
      return st.purchase;
    case "refi":
      return st.refi;
    case "rehab":
      return st.rehab;
    case "ground":
      return st.ground;
    case "income":
      return !st.ground;
  }
}

export const itemApplies = (item: ItemDef, st: StructureDef) => tagApplies(item.tag, st);

export function suggestedItemLabels(st: StructureDef): string[] {
  return ITEM_GROUPS.flatMap((g) => g.items).filter((it) => it.core && tagApplies(it.tag, st)).map((it) => it.label);
}

export interface QuoteItem {
  id: string;
  label: string;
  received: boolean;
}

export const newItemId = () => Math.random().toString(36).slice(2, 10);
export const newItem = (label: string): QuoteItem => ({ id: newItemId(), label, received: false });

// ---- the saved document -----------------------------------------------------------------------------

export interface SoftQuoteData {
  version: 1;
  structure: string;
  values: Record<string, string>;
  // Ids of the line items shown, in catalog order.
  enabled: string[];
  otherTerms: string[];
  items: QuoteItem[];
  includeItems: boolean;
}

const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

// Titles shown after the loan officer's name on the quote.
// Demo: taken from the team list, so every team member's quote carries their title.
const OFFICER_TITLES: Record<string, string> = Object.fromEntries(TEAM.map((m) => [m.name, m.title]));

export function defaultSoftQuote(lead: Lead, uwSaved: Partial<Underwriting> | null, currentUser: string): SoftQuoteData {
  const structureId = suggestStructure(lead);
  const structure = structureById(structureId);
  const uw = uwSaved ? normalizeUnderwriting(uwSaved, lead) : null;

  let asIs = "";
  if (uw) {
    const value = computeUnderwriting(uw).value;
    if (value > 0) asIs = String(Math.round(value));
  }

  const uses = (lead.use_of_proceeds ?? []).filter((u) => u.amount > 0);
  const work = uses.filter((u) => u.category === "Renovation" || u.category === "Construction").reduce((a, u) => a + u.amount, 0);
  const reserve = uses.filter((u) => u.category === "Interest Reserve").reduce((a, u) => a + u.amount, 0);
  const num = (n: number | null | undefined) => (n == null || n === 0 ? "" : String(n));
  const place = [lead.property_address, lead.city, lead.state].filter(Boolean).join(", ");
  const title = OFFICER_TITLES[currentUser];

  const values: Record<string, string> = {
    property: place,
    quoteDate: todayIso(),
    quoteNo: "",
    from: title ? `${currentUser}, ${title}` : currentUser,
    providedTo: lead.contact_name ?? "",
    ratePct: num(lead.interest_rate),
    interestPayment: INTEREST_PAYMENTS[0],
    termMin: num(lead.term_months),
    termMax: "",
    loanAmount: num(lead.loan_amount),
    purchasePrice: num(lead.purchase_price),
    totalCost: "",
    asIsValue: asIs,
    ltvPct: "",
    ltcPct: "",
    arvValue: "",
    ltarvPct: "",
    payoffAmount: "",
    cashOutAmount: "",
    equityAmount: "",
    budgetAmount: num(work),
    holdbackAmount: num(work),
    initialAdvance: "",
    drawFee: "",
    reserveAmount: num(reserve),
    reserveMonths: "",
    constructionMonths: "",
    deposit: "15000",
    originationPct: uw ? String(uw.originationPct) : "1",
    exitPct: uw ? String(uw.exitPct) : "1",
    extCount: "1",
    extMonths: "6",
    extFeePct: "1",
    minInterestMonths: "9",
    prepayText: "",
    recourse: RECOURSE_OPTIONS[0],
    dscrMin: "",
    debtYieldMin: "",
    exitStrategy: lead.exit_strategy ?? "",
    closeDays: "30",
  };

  return {
    version: 1,
    structure: structureId,
    values,
    enabled: defaultTermIds(structure),
    otherTerms: [],
    items: suggestedItemLabels(structure).map(newItem),
    includeItems: true,
  };
}

// Saved quotes keep their values; fields added later fall back to their defaults and removed line items are dropped.
export function normalizeSoftQuote(saved: Partial<SoftQuoteData>, defaults: SoftQuoteData): SoftQuoteData {
  const known = new Set(TERMS.map((t) => t.id));
  const enabled = new Set((saved.enabled ?? defaults.enabled).filter((id) => known.has(id)));
  return {
    version: 1,
    structure: STRUCTURES.some((x) => x.id === saved.structure) ? (saved.structure as string) : defaults.structure,
    values: { ...defaults.values, ...saved.values },
    enabled: TERMS.map((t) => t.id).filter((id) => enabled.has(id)),
    otherTerms: saved.otherTerms ?? [],
    items: saved.items ?? defaults.items,
    includeItems: saved.includeItems ?? true,
  };
}

// ---- resolving values ---------------------------------------------------------------------------------

// Number behind a field: what was typed, otherwise the calculated figure.
export function fieldNumber(data: SoftQuoteData, key: FieldKey): number | null {
  const st = structureById(data.structure);
  const typed = parseNum(data.values[key]);
  if (typed !== null) return typed;
  const def: FieldDef = FIELDS[key];
  return def.derive ? def.derive((k) => fieldNumber(data, k as FieldKey), st) : null;
}

export function derivedNumber(data: SoftQuoteData, key: FieldKey): number | null {
  const def: FieldDef = FIELDS[key];
  return def.derive ? def.derive((k) => fieldNumber(data, k as FieldKey), structureById(data.structure)) : null;
}

const trimNum = (n: number) => String(Number(n.toFixed(2)));

// The raw string for a field: typed value, else the calculated one, else empty.
export function fieldRaw(data: SoftQuoteData, key: FieldKey): string {
  const typed = (data.values[key] ?? "").trim();
  if (typed) return typed;
  const d = derivedNumber(data, key);
  return d === null ? "" : trimNum(d);
}

export function formatField(key: FieldKey, raw: string): string {
  const def: FieldDef = FIELDS[key];
  const n = parseNum(raw);
  if (n === null) return raw;
  if (def.kind === "money") return formatMoney(n, true);
  if (def.kind === "pct") return formatPct(n);
  return raw;
}

export function formatQuoteDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[2]}/${m[3]}/${m[1]}` : iso;
}

// ---- wording shared by the on-screen quote and the PDF --------------------------------------------------

export function computedText(c: ComputedKey, data: SoftQuoteData): string {
  switch (c) {
    case "purchaseClause": {
      // "N/A" (or any non-number) means there is no purchase price to mention.
      const raw = fieldRaw(data, "purchasePrice");
      if (!raw) return ` toward a [${FIELDS.purchasePrice.placeholder}] purchase price`;
      return parseNum(raw) === null ? "" : ` toward a ${formatField("purchasePrice", raw)} purchase price`;
    }
    case "loanWord":
      return FAMILY_WORD[structureById(data.structure).family];
    case "termTo": {
      const min = parseNum(data.values.termMin);
      const max = parseNum(data.values.termMax);
      return max !== null && max !== min ? ` to ${max}` : "";
    }
    case "extOption":
      return (parseNum(data.values.extCount) ?? 1) === 1 ? "option of" : "options of";
    case "extEach":
      return (parseNum(data.values.extCount) ?? 1) === 1 ? "" : " each";
  }
}

export function partText(part: Part, data: SoftQuoteData): string {
  if (typeof part === "string") return part;
  if ("c" in part) return computedText(part.c, data);
  const raw = fieldRaw(data, part.f);
  if (!raw) return `[${(FIELDS[part.f] as FieldDef).placeholder}]`;
  return formatField(part.f, raw);
}

export function termText(term: TermDef, data: SoftQuoteData): string {
  return term.parts(structureById(data.structure)).map((p) => partText(p, data)).join("");
}

// Fields still empty across the quote: the header and every visible line item.
export function blankFields(data: SoftQuoteData): FieldKey[] {
  const keys = new Set<FieldKey>(["property", "quoteDate", "quoteNo", "from", "providedTo"]);
  const st = structureById(data.structure);
  for (const id of data.enabled) {
    const term = termById(id);
    if (!term) continue;
    for (const p of term.parts(st)) if (typeof p !== "string" && "f" in p) keys.add(p.f);
  }
  return [...keys].filter((k) => !(FIELDS[k] as FieldDef).optional && !fieldRaw(data, k));
}
