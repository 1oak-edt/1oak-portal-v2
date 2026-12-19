// The numbers behind a deal, as a partner sees them: a written synopsis, the key metrics, and a strength and
// confidence rating for each part of the credit. Everything is worked out from the deal's own underwriting (the same
// model the team edits on the Valuation & Underwriting tab), so the memo moves when the underwriting does.
import type { Deal, DealDoc, Stage } from "../data/model";
import { underwritingNow, hasSoftQuote, hasTermSheet } from "./api";
import { extrasFor, toLead } from "./bridge";
import { computeUnderwriting, normalizeUnderwriting, type UwResult, type Underwriting } from "./utils/underwriting";

export type Confidence = "Verified" | "Underwritten" | "Indicative";
export const CONFIDENCE_SCORE: Record<Confidence, number> = { Verified: 92, Underwritten: 72, Indicative: 42 };
export const CONFIDENCE_HELP: Record<Confidence, string> = {
  Verified: "Backed by third-party documents in the data room",
  Underwritten: "Modeled by the 1Oak team from comps and market data",
  Indicative: "Sponsor-provided; not yet tied out by 1Oak",
};

export interface Factor {
  key: "collateral" | "valuation" | "cashflow" | "market" | "sponsor" | "diligence";
  label: string;
  weight: number;
  score: number; // strength, 0 to 100
  confidence: Confidence;
  headline: string; // the one number that drives it
  detail: string; // one or two plain sentences
}

export interface DealMemo {
  uw: Underwriting;
  r: UwResult;
  factors: Factor[];
  strength: number; // weighted, 0 to 100
  grade: string; // A to C
  verdict: string;
  confidence: number; // weighted data confidence, 0 to 100
  synopsis: string[];
  strengths: string[];
  watch: { risk: string; mitigant: string }[];
  // Headline figures
  value: number;
  ltv: number; // percent of underwritten value
  cushion: number; // percent the value could fall before principal is at risk
  stabilizedLtv: number;
  dscr: number | null;
  dscrProforma: number | null;
  debtYield: number | null;
  debtYieldProforma: number | null;
  noi: number;
  noiProforma: number;
  compCount: number;
  compPsf: number | null;
  compCap: number | null;
  valuePsf: number;
  perUnit: number | null;
  units: number;
  sf: number;
  equity: number | null; // sponsor cash in the deal
  equityPct: number | null; // of total cost
  reserve: number;
  reserveMonths: number;
  refiGap: number; // stabilized value at 65% less the loan: positive means a refinance pays us off with room to spare
  vacancy: number | null;
  rentGrowth: number | null;
  submarket: string | null;
  sensitivity: UwResult["sensitivity"];
}

const clamp = (n: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, n));
// Straight line between two anchor points, held flat outside them
const scale = (x: number, x0: number, y0: number, x1: number, y1: number) => clamp(y0 + ((x - x0) / (x1 - x0)) * (y1 - y0), Math.min(y0, y1), Math.max(y0, y1));
const usd = (n: number) => (Math.abs(n) >= 1e6 ? `$${(n / 1e6).toFixed(n >= 1e7 ? 1 : 2)}M` : `$${Math.round(n / 1000).toLocaleString("en-US")}K`);
const pct = (n: number, d = 0) => `${n.toFixed(d)}%`;
const STAGE_PROGRESS: Record<string, number> = { Intake: 25, Qualified: 45, Submitted: 68, Escrow: 88, Financed: 100 };

export const gradeFor = (n: number) => (n >= 85 ? "A" : n >= 77 ? "A-" : n >= 70 ? "B+" : n >= 62 ? "B" : n >= 54 ? "B-" : n >= 46 ? "C+" : "C");
export const verdictFor = (n: number) => (n >= 77 ? "High conviction" : n >= 62 ? "Solid" : n >= 48 ? "Moderate" : "Watch");
export const scoreLabel = (n: number) => (n >= 80 ? "Strong" : n >= 65 ? "Good" : n >= 50 ? "Fair" : "Weak");

export function dealMemo(deal: Deal, docs: DealDoc[]): DealMemo {
  const lead = toLead(deal);
  const uw = normalizeUnderwriting(underwritingNow(deal), lead);
  const r = computeUnderwriting(uw);
  const x = extrasFor(deal);
  const has = (cat: string) => docs.some((d) => d.deal_id === deal.id && d.category === cat);
  const stageAtLeast = (s: Stage) => (STAGE_PROGRESS[deal.stage] ?? 0) >= (STAGE_PROGRESS[s] ?? 0);

  const land = deal.asset_class === "Land" || r.current.noi <= 0;
  const build = deal.loan_type === "Construction";
  const value = r.value || deal.value || deal.loan_amount / 0.65;
  const ltvPct = (deal.loan_amount / value) * 100;
  const cushion = 100 - ltvPct;
  const stabilizedValue = r.valueProforma > 0 ? r.valueProforma : value;
  const stabilizedLtv = (deal.loan_amount / stabilizedValue) * 100;
  const ds = deal.loan_amount * (deal.rate / 100) * (365 / 360);
  const dscr = !land && ds > 0 ? r.current.noi / ds : null;
  const dscrPf = !land && ds > 0 ? r.proforma.noi / ds : null;
  const dy = !land ? (r.current.noi / deal.loan_amount) * 100 : null;
  const dyPf = !land ? (r.proforma.noi / deal.loan_amount) * 100 : null;
  const comps = uw.saleComps.filter((c) => c.include && c.price > 0);
  const compPsfs = comps.filter((c) => c.sf > 0).map((c) => c.price / c.sf);
  const compPsf = compPsfs.length ? compPsfs.reduce((a, b) => a + b, 0) / compPsfs.length : null;
  const compCaps = comps.map((c) => c.capRate).filter((c) => c > 0);
  const compCap = compCaps.length ? compCaps.reduce((a, b) => a + b, 0) / compCaps.length : null;
  const sm = uw.submarkets?.[0] ?? null;
  const equity = x.equity_contribution ?? (deal.purchase_price ? Math.max(0, deal.purchase_price - deal.loan_amount) : null);
  // Sponsor cash as a share of the total capitalization (their equity plus our loan)
  const equityPct = equity != null && equity > 0 ? (equity / (equity + deal.loan_amount)) * 100 : null;
  const reserveMonths = uw.interestReserveMonths;
  const reserve = r.interestReserve;
  const refiGap = stabilizedValue * 0.65 - deal.loan_amount;
  // Per-unit pricing only means something for residential and hotel keys, not commercial suites
  const unitAsset = ["Multifamily", "Single-Family / SFR", "Hospitality"].includes(deal.asset_class);
  // Only the residential (or hotel) rows count as units: a ground-floor restaurant or an office suite in the same building
  // is commercial space, described by its SF
  const unitRows = uw.mix.filter((m) => m.type === deal.asset_class);
  const otherRows = uw.mix.filter((m) => m.type !== deal.asset_class);
  const units = unitAsset ? unitRows.reduce((a, m) => a + (m.units || 0), 0) : r.subjectUnits;
  const otherSf = otherRows.reduce((a, m) => a + (m.sf || 0) * (m.units || 0), 0);
  const otherTypes = Array.from(new Set(otherRows.map((m) => m.type.toLowerCase())));
  // A building that also holds commercial space is priced per SF: its value isn't all in the units
  const perUnit = unitAsset && units > 0 && otherSf === 0 ? value / units : null;

  // ---- 1. collateral coverage: how far the value can fall before the loan is impaired
  const collateral: Factor = {
    key: "collateral", label: "Collateral coverage", weight: 0.28,
    // 55% LTV or lower is excellent for a bridge lender; 80% and up leaves little room
    score: Math.round(scale(ltvPct, 55, 95, 80, 20)),
    confidence: has("BOV & Appraisals") || deal.stage === "Escrow" ? "Verified" : comps.length >= 3 ? "Underwritten" : "Indicative",
    headline: `${pct(ltvPct)} LTV`,
    detail: `The loan is ${pct(ltvPct)} of the ${usd(value)} underwritten value. Value would have to fall ${pct(cushion)} before first-lien principal is at risk.`,
  };

  // ---- 2. valuation support: do the comps agree with our value?
  const compValue = r.salesCompValue;
  const gap = compValue > 0 ? Math.abs(compValue - value) / value : null;
  const valuation: Factor = {
    key: "valuation", label: "Valuation support", weight: 0.14,
    score: Math.round(clamp((gap == null ? 55 : scale(gap * 100, 3, 95, 25, 30)) - (comps.length < 3 ? 15 : 0))),
    confidence: has("BOV & Appraisals") ? "Verified" : comps.length >= 3 ? "Underwritten" : "Indicative",
    headline: gap == null ? `${comps.length} comps` : `${comps.length} comps · ${gap < 0.005 ? "in line" : `${pct(gap * 100, 1)} ${compValue > value ? "above" : "below"}`}`,
    detail: compPsf
      ? `${comps.length} comparable sales average $${Math.round(compPsf).toLocaleString("en-US")}/SF${compCap ? ` at a ${compCap.toFixed(2)}% cap` : ""}, against $${Math.round(r.valuePsf || value / Math.max(1, r.subjectSf)).toLocaleString("en-US")}/SF in our underwriting${gap != null ? `; the comp-implied value is within ${pct(gap * 100, 1)} of ours` : ""}.`
      : `Valued off the ${deal.purchase_price ? "contract price" : "sponsor's stated value"} and nearby closed sales.`,
  };

  // ---- 3. cash flow: does the property carry the debt, now and once stabilized?
  const dyScore = dy == null ? 35 : scale(dy, 6, 20, 13, 95);
  const dscrScore = dscr == null ? 30 : scale(dscr, 0.8, 20, 1.5, 95);
  const pfLift = dscrPf != null && dscrPf >= 1.2 ? 6 : 0;
  const reserveLift = reserveMonths >= 6 ? 5 : reserveMonths > 0 ? 2 : 0;
  const cashflow: Factor = {
    key: "cashflow", label: "Cash flow & coverage", weight: 0.2,
    score: Math.round(clamp(dyScore * 0.55 + dscrScore * 0.45 + pfLift + reserveLift)),
    confidence: has("Property Financials") ? "Verified" : stageAtLeast("Qualified") ? "Underwritten" : "Indicative",
    headline: land ? "No income (land)" : `${dscr!.toFixed(2)}x DSCR · ${pct(dy!, 1)} DY`,
    detail: land
      ? `Raw land carries no income; ${reserveMonths ? `a ${reserveMonths}-month interest reserve (${usd(reserve)}) covers debt service` : "the sponsor pays interest out of pocket"} until the exit.`
      : build
      ? `On completion, projected NOI of ${usd(r.current.noi)} covers interest ${dscr!.toFixed(2)}x (a ${pct(dy!, 1)} debt yield), rising to ${dscrPf!.toFixed(2)}x at stabilization. ${reserveMonths ? `A ${reserveMonths}-month interest reserve (${usd(reserve)}) carries the loan through construction.` : "The sponsor carries interest during construction."}`
      : `In-place NOI of ${usd(r.current.noi)} covers interest ${dscr!.toFixed(2)}x (a ${pct(dy!, 1)} debt yield). Pro forma NOI of ${usd(r.proforma.noi)} lifts that to ${dscrPf!.toFixed(2)}x${reserveMonths ? `, and a ${reserveMonths}-month interest reserve (${usd(reserve)}) is funded at closing` : ""}.`,
  };

  // ---- 4. market: submarket vacancy, rent growth and new supply
  const market: Factor = sm
    ? {
        key: "market", label: "Market", weight: 0.1,
        score: Math.round(clamp(scale(sm.vacancyPct, 4, 92, 13, 35) * 0.6 + scale(sm.rentGrowthPct, -1, 30, 4, 95) * 0.4 - (sm.underConstruction > sm.inventory * 0.05 ? 8 : 0))),
        confidence: "Underwritten",
        headline: `${pct(sm.vacancyPct, 1)} vacancy`,
        detail: `${sm.name} (${sm.period}): ${pct(sm.vacancyPct, 1)} vacancy, rents ${sm.rentGrowthPct >= 0 ? "up" : "down"} ${pct(Math.abs(sm.rentGrowthPct), 1)} year over year, market cap rate ${sm.capRatePct.toFixed(2)}%.`,
      }
    : { key: "market", label: "Market", weight: 0.1, score: 55, confidence: "Indicative", headline: `${deal.city}, ${deal.state}`, detail: deal.asset_class === "Land" ? `No submarket report for land; read from the comparable land sales around ${deal.city}.` : `No CoStar submarket report entered yet; read from the ${comps.length} sale and ${uw.rentComps.filter((c) => c.include).length} rent comps around ${deal.city}.` };

  // ---- 5. sponsor & exit: cash at risk ahead of us, and whether the exit works on our numbers
  const eqScore = equityPct == null ? 50 : scale(equityPct, 10, 30, 40, 95);
  const exitScore = scale(refiGap / deal.loan_amount * 100, -15, 20, 15, 95);
  const sponsor: Factor = {
    key: "sponsor", label: "Sponsor & exit", weight: 0.16,
    score: Math.round(eqScore * 0.45 + exitScore * 0.55),
    confidence: has("Borrower Information") || has("Purchase Agreements") ? "Verified" : stageAtLeast("Submitted") ? "Underwritten" : "Indicative",
    headline: equity != null ? `${usd(equity)} sponsor equity` : deal.exit_strategy,
    detail: `${equity != null ? `The sponsor has ${usd(equity)} of cash in the deal ahead of our position. ` : ""}${deal.exit_strategy} exit: at the ${usd(stabilizedValue)} stabilized value a 65% refinance ${refiGap >= 0 ? `repays the loan with ${usd(refiGap)} to spare` : `falls ${usd(-refiGap)} short, so the plan relies on a sale or more paydown`}.`,
  };

  // ---- 6. diligence: how far along the file is
  const docCount = new Set(docs.filter((d) => d.deal_id === deal.id).map((d) => d.category)).size;
  const diligenceScore = clamp((STAGE_PROGRESS[deal.stage] ?? 20) * 0.7 + docCount * 6 + (hasTermSheet(deal.id) ? 8 : hasSoftQuote(deal.id) ? 4 : 0));
  const diligence: Factor = {
    key: "diligence", label: "Diligence progress", weight: 0.12,
    score: Math.round(diligenceScore),
    confidence: "Verified",
    headline: deal.stage === "Escrow" ? "In escrow" : `${deal.stage} stage`,
    detail: `${deal.stage === "Escrow" ? "Title, appraisal and loan documents are in progress for closing." : deal.stage === "Submitted" ? "The loan has been submitted for credit approval." : deal.stage === "Qualified" ? "The sponsor and property have cleared 1Oak's initial screen." : "Early look: numbers are the sponsor's until the file is qualified."} ${docCount} of 10 data-room categories are in.`,
  };

  const factors = [collateral, valuation, cashflow, market, sponsor, diligence];
  const strength = Math.round(factors.reduce((a, f) => a + f.score * f.weight, 0));
  const confidence = Math.round(factors.reduce((a, f) => a + CONFIDENCE_SCORE[f.confidence] * f.weight, 0));

  // ---- synopsis, in plain words
  const commercial = unitAsset && otherSf > 0 ? ` with ${Math.round(otherSf).toLocaleString("en-US")} SF of ${otherTypes.join(" and ")} space` : "";
  const size = units > 1 && unitAsset
    ? `${units}-${deal.asset_class === "Hospitality" ? "key" : "unit"} ${deal.asset_class.toLowerCase()}`
    : r.subjectSf > 0 ? `${Math.round(r.subjectSf).toLocaleString("en-US")} SF ${deal.asset_class.toLowerCase()}` : deal.asset_class.toLowerCase();
  const vintage = build ? " (ground-up construction)" : x.year_built ? `, built in ${x.year_built}${x.year_renovated ? ` and renovated in ${x.year_renovated}` : ""}` : "";
  const purpose = deal.purchase_price
    ? `The sponsor is acquiring the asset for ${usd(deal.purchase_price)}${equity ? ` with ${usd(equity)} of their own equity` : ""}.`
    : deal.loan_type === "Construction" ? "Proceeds fund vertical construction against a fixed-price contract, drawn as work is completed."
    : deal.loan_type === "Refinance" ? "Proceeds retire the existing lender and fund closing costs." : "Proceeds take out the current lender and fund the business plan.";
  const synopsis = [
    `A ${usd(deal.loan_amount)} first-lien ${deal.loan_type.toLowerCase()} loan secured by a ${size} property${commercial} in ${deal.city}, ${deal.state}${vintage}. ${purpose}`,
    land
      ? `We value the site at ${usd(value)} off the contract price and closed land sales, putting the loan at ${pct(ltvPct)} of value.`
      : build
      ? `We value the completed project at ${usd(value)}${perUnit ? ` (${usd(perUnit)} per unit)` : r.valuePsf ? ` ($${Math.round(r.valuePsf)}/SF)` : ""}, putting the loan at ${pct(ltvPct)} of value. Projected NOI on completion is ${usd(r.current.noi)}, a ${pct(dy!, 1)} debt yield, rising to ${usd(r.proforma.noi)} once leased up.`
      : `We underwrite the property at ${usd(value)} (${r.valueBasisLabel.charAt(0).toLowerCase() + r.valueBasisLabel.slice(1)}${perUnit ? `, ${usd(perUnit)} per unit` : r.valuePsf ? `, $${Math.round(r.valuePsf)}/SF` : ""}), putting the loan at ${pct(ltvPct)} LTV. In-place NOI is ${usd(r.current.noi)}, a ${pct(dy!, 1)} debt yield, rising to ${usd(r.proforma.noi)} on the pro forma.`,
    `The loan runs ${deal.term_months} months at ${deal.rate}% with ${deal.points} points, interest only. The planned exit is a ${deal.exit_strategy.toLowerCase()}; at stabilization the loan is ${pct(stabilizedLtv)} of value.`,
  ];

  const strengths: string[] = [];
  const watch: { risk: string; mitigant: string }[] = [];
  if (ltvPct <= 65) strengths.push(`Low leverage: ${pct(cushion)} of value sits beneath the loan.`);
  if (gap != null && gap <= 0.08 && comps.length >= 3) strengths.push(`Value is backed by ${comps.length} comparable sales within ${pct(gap * 100, 1)} of our number.`);
  if (dscrPf != null && dscrPf >= 1.2) strengths.push(`Stabilized income covers interest ${dscrPf.toFixed(2)}x.`);
  if (equityPct != null && equityPct >= 25) strengths.push(`Meaningful sponsor equity: ${usd(equity!)} (${pct(equityPct)} of cost) is at risk ahead of us.`);
  if (refiGap > deal.loan_amount * 0.08) strengths.push(`The exit works on our numbers: a 65% refinance clears the loan by ${usd(refiGap)}.`);
  if (sm && sm.vacancyPct <= 6) strengths.push(`Tight submarket at ${pct(sm.vacancyPct, 1)} vacancy.`);
  if (deal.stage === "Escrow") strengths.push("Closing is underway: title, appraisal and documents are in progress.");

  if (build && dscr != null && dscr < 1) watch.push({ risk: `Projected income at completion covers interest ${dscr.toFixed(2)}x at the construction rate.`, mitigant: reserveMonths ? `A ${reserveMonths}-month interest reserve (${usd(reserve)}) carries the loan until it is refinanced or sold.` : "The sponsor carries interest until the exit." });
  else if (dscr != null && dscr < 1) watch.push({ risk: `In-place income covers interest only ${dscr.toFixed(2)}x at the bridge rate.`, mitigant: reserveMonths ? `A ${reserveMonths}-month interest reserve (${usd(reserve)}) is funded at closing while the business plan lifts NOI to ${usd(r.proforma.noi)}.` : `Debt service is guaranteed by the sponsor until the pro forma NOI of ${usd(r.proforma.noi)} is reached.` });
  if (land) watch.push({ risk: "Land produces no income to pay the loan.", mitigant: `Leverage is held to ${pct(ltvPct)} and ${reserveMonths ? `a ${reserveMonths}-month reserve covers interest` : "the sponsor pays interest monthly"}.` });
  if (ltvPct > 70) watch.push({ risk: `Leverage is on the higher side at ${pct(ltvPct)} LTV.`, mitigant: `Stabilized LTV falls to ${pct(stabilizedLtv)} once the business plan is complete.` });
  if (refiGap < 0) watch.push({ risk: `A 65% refinance at stabilized value falls ${usd(-refiGap)} short of payoff.`, mitigant: `The exit relies on a sale or a higher-leverage takeout; a ${deal.exit_strategy.toLowerCase()} at the ${usd(stabilizedValue)} value covers the loan ${(stabilizedValue / deal.loan_amount).toFixed(2)}x.` });
  if (sm && sm.vacancyPct > 9) watch.push({ risk: `Submarket vacancy is elevated at ${pct(sm.vacancyPct, 1)}.`, mitigant: `Underwritten rents are set against ${uw.rentComps.filter((c) => c.include).length} leased comps rather than asking rents.` });
  if (deal.loan_type === "Construction") watch.push({ risk: "Construction carries completion and cost-overrun risk.", mitigant: "Funds are drawn only against inspected work, with a contingency in the budget." });
  if (deal.stage === "Intake" || deal.stage === "Qualified") watch.push({ risk: "Early-stage file: some figures are still the sponsor's.", mitigant: "Allocations are only confirmed after credit approval and third-party reports." });

  return {
    uw, r, factors, strength, grade: gradeFor(strength), verdict: verdictFor(strength), confidence, synopsis,
    strengths: strengths.slice(0, 4), watch: watch.slice(0, 3),
    value, ltv: ltvPct, cushion, stabilizedLtv, dscr, dscrProforma: dscrPf, debtYield: dy, debtYieldProforma: dyPf,
    noi: r.current.noi, noiProforma: r.proforma.noi, compCount: comps.length, compPsf, compCap, valuePsf: r.valuePsf, perUnit,
    units, sf: r.subjectSf, equity, equityPct, reserve, reserveMonths, refiGap,
    vacancy: sm?.vacancyPct ?? null, rentGrowth: sm?.rentGrowthPct ?? null, submarket: sm?.name ?? null, sensitivity: r.sensitivity,
  };
}
