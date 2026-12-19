import { useMemo, useState, type ReactNode } from "react";
import { ASSET_CLASSES, type Lead, type PropertyAddress } from "../../types";
import { comparesPerUnit, diffPct, inSegment, subjectFigures, rentCompsIn, rentSegments, rentStats, saleCompsIn, saleSegments, saleStats, subjectSegment, usableRent, usableSale, type CompSegment } from "../../utils/compStats";
import { rentMonthly } from "../../utils/underwriting";
import { compLink, newSubmarket, type SubmarketStat, type Underwriting, type UwResult } from "../../utils/underwriting";
import { money } from "../../utils/underwritingFormat";
import { Card, NumField, SmallButton, TextField } from "./fields";
import { CompScatter } from "./CompScatter";
import { buildPropertyChoices, PropertyLink } from "./PropertyLink";

interface Props {
  uw: Underwriting;
  calc: UwResult;
  lead: Lead;
  addresses: PropertyAddress[];
  update: (fn: (u: Underwriting) => Underwriting) => void;
}

const SALE_COLOR = "#C9A24D";
const RENT_COLOR = "#5C6B3A";
const INK = "#232C17";
const RED = "#9B3D2E";

const pct1 = (n: number | null, d = 1) => (n == null ? "—" : `${n.toFixed(d)}%`);
const signed = (n: number, d = 1, suffix = "%") => {
  const r = Number(n.toFixed(d)); // so a rounding to zero reads 0.0%, never −0.0%
  return `${r > 0 ? "+" : r < 0 ? "−" : ""}${Math.abs(r).toFixed(d)}${suffix}`;
};

// Trend pill after the zip's Delta badge: a small arrow and the figure, green when the move is favourable, rose when not.
function Delta({ value, text, lowerIsBetter = false }: { value: number | null; text?: string; lowerIsBetter?: boolean }) {
  if (value == null || !Number.isFinite(value)) return null;
  const flat = Math.abs(value) < 0.05;
  const good = lowerIsBetter ? value < 0 : value > 0;
  const tone = flat ? "bg-foreground/[0.05] text-oak-sage" : good ? "bg-emerald-500/10 text-emerald-700" : "bg-rose-500/10 text-rose-700";
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums ${tone}`}>
      {!flat && (
        <svg viewBox="0 0 10 8" className="h-2 w-2.5 shrink-0" fill="currentColor" aria-hidden>
          {value > 0 ? <path d="M5 0 10 8H0z" /> : <path d="M0 0h10L5 8z" />}
        </svg>
      )}
      {text ?? signed(value)}
    </span>
  );
}

// A figure card: a quiet label, a large value, an optional note, and an optional thin range track with the average marked.
function Tile({ label, value, sub, range }: { label: string; value: string; sub?: string; range?: { min: number; max: number; at: number } }) {
  const span = range ? range.max - range.min : 0;
  const pos = range && span > 0 ? Math.min(100, Math.max(0, ((range.at - range.min) / span) * 100)) : 50;
  return (
    <div className="rounded-lg border border-oak-line/70 bg-card px-3.5 py-3">
      <div className="text-[11px] text-oak-sage">{label}</div>
      <div className="mt-1 text-[20px] font-semibold leading-none tabular-nums text-oak-ink">{value}</div>
      {range && (
        <div className="relative mt-2.5 h-1 rounded-full bg-foreground/[0.06]" aria-hidden>
          <div className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-oak-dark shadow-card" style={{ left: `${pos}%` }} />
        </div>
      )}
      {sub && <div className="mt-1.5 text-[11px] text-oak-sagelight">{sub}</div>}
    </div>
  );
}

interface BarRow {
  label: string;
  value: number;
}
interface RefLine {
  label: string;
  value: number;
  color: string;
}

// One bar per comp on a soft track with rounded ends, the subject and the average as thin dashed rules running down the chart,
// named once in a legend above rather than printed over the bars. Hovering a row shows its figures against the average.
function Bars({ rows, refs, color, fmt, empty, limit = 10 }: { rows: BarRow[]; refs: RefLine[]; color: string; fmt: (n: number) => string; empty: string; limit?: number }) {
  if (rows.length === 0) return <div className="rounded-lg border border-dashed border-oak-line px-3 py-8 text-center text-[12px] text-oak-sagelight">{empty}</div>;
  const shown = [...rows].sort((a, b) => b.value - a.value).slice(0, limit);
  const hidden = rows.length - shown.length;
  const max = Math.max(...shown.map((r) => r.value), ...refs.map((r) => r.value), 1) * 1.04;
  const pct = (v: number) => `${(v / max) * 100}%`;
  const avgRef = refs.find((r) => r.label === "Avg");
  const COL = "grid grid-cols-[minmax(0,128px)_minmax(0,1fr)_64px] items-center gap-x-2.5";
  return (
    <div>
      {refs.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-x-3.5 gap-y-1 text-[11px] text-oak-sage">
          {refs.map((r) => (
            <span key={r.label} className="inline-flex items-center gap-1.5">
              <svg width="14" height="6" aria-hidden>
                <line x1="0" x2="14" y1="3" y2="3" stroke={r.color} strokeWidth="2" strokeDasharray="3 2" strokeLinecap="round" />
              </svg>
              {r.label} <span className="font-semibold tabular-nums text-oak-ink">{fmt(r.value)}</span>
            </span>
          ))}
        </div>
      )}
      <div className="relative" role="img" aria-label="Bar chart of each comp">
        {/* Reference rules sit over the track column only. */}
        <div className={`pointer-events-none absolute inset-0 ${COL}`} aria-hidden>
          <span />
          <div className="relative h-full">
            {refs.map((r) => (
              <span key={r.label} className="absolute inset-y-0 border-l-[1.5px] border-dashed" style={{ left: pct(r.value), borderColor: r.color }} />
            ))}
          </div>
          <span />
        </div>
        {shown.map((r, i) => {
          const d = avgRef ? ((r.value - avgRef.value) / avgRef.value) * 100 : null;
          return (
            <div key={i} className={`group relative ${COL} rounded-md py-[5px] hover:bg-foreground/[0.03]`}>
              <span className="truncate text-right text-[11px] text-oak-sage group-hover:text-oak-ink" title={r.label}>
                {r.label}
              </span>
              <div className="h-2 rounded-full bg-foreground/[0.05]">
                <div className="h-full rounded-full" style={{ width: pct(r.value), minWidth: 6, background: color }} />
              </div>
              <span className="text-[11px] font-semibold tabular-nums text-oak-ink">{fmt(r.value)}</span>
              <div className="pointer-events-none absolute left-1/2 top-full z-10 hidden min-w-[150px] -translate-x-1/2 rounded-md border border-oak-line bg-card px-2.5 py-1.5 text-[11px] shadow-pop group-hover:block">
                <div className="font-semibold text-oak-ink">{r.label}</div>
                <div className="mt-0.5 flex items-center justify-between gap-3 tabular-nums text-oak-sage">
                  <span>{fmt(r.value)}</span>
                  {d != null && <span>{signed(d)} vs avg</span>}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {hidden > 0 && <div className="mt-1 text-right text-[11px] text-oak-sagelight">and {hidden} more in the table below</div>}
    </div>
  );
}

const label = (c: { address: string }, i: number) => c.address.trim() || `Comp ${i + 1}`;

// Comp-type filter: "All" plus one chip per asset type (and, for rent comps, per unit or space type within it).
function SegChips({ segs, value, onChange, label: l }: { segs: CompSegment[]; value: string; onChange: (k: string) => void; label: string }) {
  if (segs.length < 2) return null;
  const chip = (key: string, text: string, sub = false) => (
    <button
      key={key}
      type="button"
      onClick={() => onChange(key)}
      aria-pressed={value === key}
      className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${value === key ? "border-oak-dark bg-oak-dark text-oak-cream" : `border-oak-line text-oak-sage hover:border-oak-sage ${sub ? "border-dashed" : ""}`}`}
    >
      {text}
    </button>
  );
  return (
    <div className="mb-2.5 flex flex-wrap gap-1" role="group" aria-label={l}>
      {chip("all", "All types")}
      {segs.map((sg) => chip(sg.key, sg.label, !!sg.subtype))}
    </div>
  );
}

export function CompsDashboard({ uw, calc, lead, addresses, update }: Props) {
  const choices = useMemo(() => buildPropertyChoices(lead, addresses), [lead.property_address, lead.city, lead.state, addresses]);
  const multi = addresses.length > 0;
  const valid = useMemo(() => new Set(addresses.map((a) => a.id)), [addresses]);
  const [sel, setSel] = useState<string>("all"); // "all" or a property id
  const view = !multi || !choices.some((c) => c.id === sel) ? "all" : sel;
  const scope = view === "all" ? undefined : { property: view, valid };

  const allSales = saleCompsIn(uw, scope);
  const allRents = rentCompsIn(uw, scope);
  // Comp type in view on each side. A type that no longer exists (comps edited, property changed) falls back to all.
  const saleSegs = useMemo(() => saleSegments(allSales), [allSales]);
  const rentSegs = useMemo(() => rentSegments(allRents), [allRents]);
  const [saleKey, setSaleKey] = useState("all");
  const [rentKey, setRentKey] = useState("all");
  const saleSeg = saleSegs.find((x) => x.key === saleKey) ?? null;
  const rentSeg = rentSegs.find((x) => x.key === rentKey) ?? null;
  const sales = allSales.filter((c) => inSegment(c, saleSeg));
  const rents = allRents.filter((c) => inSegment(c, rentSeg));
  const ss = saleStats(sales);
  const rs = rentStats(rents);
  const subject = subjectSegment(uw, scope, rentSeg);
  const purchasePsf = view === "all" && !saleSeg && (lead.purchase_price ?? 0) > 0 && calc.subjectSf > 0 ? (lead.purchase_price as number) / calc.subjectSf : null;
  // A unit type (2 Bed / 2 Bath, Suite...) with subject units reads per unit per month as well as per SF.
  const unitRents = comparesPerUnit(rentSeg) && subject.units > 0 && subject.unitRentCurrent != null;
  const salePoints: BarRow[] = sales.map((c, i) => ({ c, i })).filter(({ c }) => usableSale(c)).map(({ c, i }) => ({ label: label(c, i), value: c.price / c.sf }));
  const rentPoints: BarRow[] = rents.map((c, i) => ({ c, i })).filter(({ c }) => usableRent(c)).map(({ c, i }) => ({ label: label(c, i), value: c.rentPsf }));

  const saleRefs: RefLine[] = [
    ...(ss.psfAvg != null ? [{ label: "Avg", value: ss.psfAvg, color: INK }] : []),
    ...(purchasePsf != null ? [{ label: "Purchase", value: purchasePsf, color: RED }] : []),
  ];
  const rentRefs: RefLine[] = [
    ...(rs.psfAvg != null ? [{ label: "Avg", value: rs.psfAvg, color: INK }] : []),
    ...(subject.currentPsf != null ? [{ label: "In place", value: subject.currentPsf, color: RED }] : []),
    ...(subject.proformaPsf != null ? [{ label: "Pro forma", value: subject.proformaPsf, color: "#7A5C24" }] : []),
  ];

  // Pricing map subject: our underwritten cap against the purchase $/SF, or the concluded value $/SF when there is no price.
  const buyPsf = (lead.purchase_price ?? 0) > 0 && calc.subjectSf > 0 ? (lead.purchase_price as number) / calc.subjectSf : null;
  const mapPsf = view === "all" ? (buyPsf ?? (calc.valuePsf > 0 ? calc.valuePsf : null)) : null;
  const mapCount = sales.filter((c) => usableSale(c) && c.capRate > 0).length;
  const showMap = mapCount >= 2;

  // The headline moves: purchase price against the sale comps, and the rent being underwritten against the rent comps.
  const saleDelta = diffPct(purchasePsf, ss.psfAvg);
  const rentDelta = diffPct(subject.proformaPsf ?? subject.currentPsf, rs.psfAvg);

  // Subject against the comps
  const compare: { metric: string; subject: string; comps: string; diff: number | null; lowerIsBetter: boolean }[] = [];
  if (purchasePsf != null && ss.psfAvg != null) compare.push({ metric: "Purchase price $/SF vs sale comps", subject: money(purchasePsf, 0), comps: money(ss.psfAvg, 0), diff: diffPct(purchasePsf, ss.psfAvg), lowerIsBetter: true });
  const rentTag = rentSeg ? ` (${rentSeg.label})` : "";
  const saleTag = saleSeg ? ` (${saleSeg.label})` : "";
  if (subject.currentPsf != null && rs.psfAvg != null) compare.push({ metric: `In-place rent $/SF/yr vs rent comps${rentTag}`, subject: money(subject.currentPsf, 2), comps: money(rs.psfAvg, 2), diff: diffPct(subject.currentPsf, rs.psfAvg), lowerIsBetter: false });
  if (subject.unitRentCurrent != null && rs.moAvg != null && unitRents) compare.push({ metric: `In-place rent / unit / mo vs rent comps${rentTag}`, subject: money(subject.unitRentCurrent, 0), comps: money(rs.moAvg, 0), diff: diffPct(subject.unitRentCurrent, rs.moAvg), lowerIsBetter: false });
  if (subject.unitRentProforma != null && rs.moAvg != null && unitRents) compare.push({ metric: `Pro forma rent / unit / mo vs rent comps${rentTag}`, subject: money(subject.unitRentProforma, 0), comps: money(rs.moAvg, 0), diff: diffPct(subject.unitRentProforma, rs.moAvg), lowerIsBetter: true });
  if (subject.proformaPsf != null && rs.psfAvg != null) compare.push({ metric: `Pro forma rent $/SF/yr vs rent comps${rentTag}`, subject: money(subject.proformaPsf, 2), comps: money(rs.psfAvg, 2), diff: diffPct(subject.proformaPsf, rs.psfAvg), lowerIsBetter: true });
  if (uw.capRateCurrent > 0 && ss.capAvg != null) compare.push({ metric: `Underwritten cap rate vs sale comps${saleTag}`, subject: pct1(uw.capRateCurrent, 2), comps: pct1(ss.capAvg, 2), diff: uw.capRateCurrent - ss.capAvg, lowerIsBetter: false });

  // ---- submarket benchmarks
  const all = uw.submarkets ?? [];
  const entries = all.filter((s) => view === "all" || compLink(s, valid) === null || compLink(s, valid) === view);
  const setSub = (id: string, patch: Partial<SubmarketStat>) => update((u) => ({ ...u, submarkets: (u.submarkets ?? []).map((s) => (s.id === id ? { ...s, ...patch } : s)) }));
  const addSub = () =>
    update((u) => ({ ...u, submarkets: [...(u.submarkets ?? []), newSubmarket(u.mix[0]?.type ?? "", view === "all" ? undefined : view)] }));

  return (
    <Card
      title="Comps analytics"
      right={
        multi ? (
          <div className="flex flex-wrap items-center justify-end gap-1.5" role="group" aria-label="Property">
            {[{ id: "all", number: 0, label: "All properties" }, ...choices].map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSel(c.id)}
                title={c.number ? c.label : undefined}
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${view === c.id ? "border-oak-dark bg-oak-dark text-oak-cream" : "border-oak-line text-oak-sage hover:border-oak-sage"}`}
              >
                {c.number ? `Property ${c.number}` : c.label}
              </button>
            ))}
          </div>
        ) : undefined
      }
    >
      {multi && view !== "all" && <div className="mb-3 text-[12px] text-oak-sage">{choices.find((c) => c.id === view)?.label}. Comps linked to this property, plus comps that apply to every property.</div>}

      <div className="grid gap-5 lg:grid-cols-2">
        <section aria-label="Sale comps">
          <div className="mb-2 flex items-baseline justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-[14px] font-semibold text-oak-ink">Sale comps</h4>
              <Delta value={saleDelta == null ? null : saleDelta * 100} lowerIsBetter text={saleDelta == null ? undefined : `${signed(saleDelta * 100)} purchase vs comps`} />
            </div>
            <span className="text-[11px] text-oak-sagelight">{ss.n} of {ss.total} used</span>
          </div>
          <SegChips segs={saleSegs} value={saleSeg ? saleSeg.key : "all"} onChange={setSaleKey} label="Sale comp type" />
          <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Tile label="Avg $/SF" value={ss.psfAvg != null ? money(ss.psfAvg, 0) : "—"} sub={ss.psfMedian != null ? `median ${money(ss.psfMedian, 0)}` : undefined} />
            <Tile label="$/SF range" value={ss.psfMin != null ? `${money(ss.psfMin, 0)} – ${money(ss.psfMax, 0)}` : "—"} range={ss.psfMin != null && ss.psfMax != null && ss.psfAvg != null ? { min: ss.psfMin, max: ss.psfMax, at: ss.psfAvg } : undefined} sub={ss.psfMin != null ? "dot marks the average" : undefined} />
            <Tile label="Avg cap rate" value={pct1(ss.capAvg, 2)} range={ss.capMin != null && ss.capMax != null && ss.capAvg != null ? { min: ss.capMin, max: ss.capMax, at: ss.capAvg } : undefined} sub={ss.capMin != null ? `${pct1(ss.capMin, 2)} – ${pct1(ss.capMax, 2)}` : undefined} />
            <Tile label="Avg sale price" value={ss.priceAvg != null ? money(ss.priceAvg) : "—"} />
            <Tile label="Avg $/unit" value={ss.perUnitAvg != null ? money(ss.perUnitAvg, 0) : "—"} sub={ss.perUnitN ? `${ss.perUnitN} multifamily comps` : undefined} />
            <Tile label="Avg days on market" value={ss.domAvg != null ? ss.domAvg.toFixed(0) : "—"} sub={ss.yearAvg != null ? `avg year built ${ss.yearAvg.toFixed(0)}` : undefined} />
          </div>
          <Bars rows={salePoints} refs={saleRefs} color={SALE_COLOR} fmt={(n) => money(n, 0)} empty="Add sale comps with a price and SF to see them here." />
          {showMap && (
            <div className="mt-5 border-t border-oak-line/70 pt-4">
              <div className="mb-1 flex items-baseline justify-between gap-2">
                <h4 className="text-[14px] font-semibold text-oak-ink">Pricing map</h4>
                <span className="text-[11px] text-oak-sagelight">$/SF against cap rate, each sale comp</span>
              </div>
              <CompScatter comps={sales} allComps={allSales} subjectCap={uw.capRateCurrent > 0 ? uw.capRateCurrent : null} subjectPsf={mapPsf} subjectLabel={buyPsf != null ? "Subject: purchase $/SF at our cap" : "Subject: concluded value $/SF at our cap"} avgPsf={ss.psfAvg} />
            </div>
          )}
          <ByType side="sale" saleSegs={saleSegs} rentSegs={rentSegs} sales={allSales} rents={allRents} uw={uw} scope={scope} saleKey={saleSeg?.key ?? "all"} rentKey={rentSeg?.key ?? "all"} pickSale={setSaleKey} pickRent={setRentKey} />
        </section>

        <section aria-label="Rent comps">
          <div className="mb-2 flex items-baseline justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-[14px] font-semibold text-oak-ink">Rent comps</h4>
              <Delta value={rentDelta == null ? null : rentDelta * 100} lowerIsBetter text={rentDelta == null ? undefined : `${signed(rentDelta * 100)} ${subject.proformaPsf != null ? "pro forma" : "in place"} vs comps`} />
            </div>
            <span className="text-[11px] text-oak-sagelight">{rs.n} of {rs.total} used</span>
          </div>
          <SegChips segs={rentSegs} value={rentSeg ? rentSeg.key : "all"} onChange={setRentKey} label="Rent comp type" />
          <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Tile label="Avg $/SF/yr" value={rs.psfAvg != null ? money(rs.psfAvg, 2) : "—"} sub={rs.psfMedian != null ? `median ${money(rs.psfMedian, 2)}` : undefined} />
            <Tile label="$/SF/yr range" value={rs.psfMin != null ? `${money(rs.psfMin, 2)} – ${money(rs.psfMax, 2)}` : "—"} range={rs.psfMin != null && rs.psfMax != null && rs.psfAvg != null ? { min: rs.psfMin, max: rs.psfMax, at: rs.psfAvg } : undefined} sub={rs.psfMin != null ? "dot marks the average" : undefined} />
            <Tile label="Avg $/MO" value={rs.moAvg != null ? money(rs.moAvg, 0) : "—"} sub={rs.sfAvg != null ? `avg ${rs.sfAvg.toLocaleString(undefined, { maximumFractionDigits: 0 })} SF` : undefined} />
            {unitRents ? (
              <>
                <Tile label="In-place rent / unit" value={subject.unitRentCurrent != null ? money(subject.unitRentCurrent, 0) : "—"} sub={subject.units ? `${subject.units} subject units, per month` : "no subject units of this type"} />
                <Tile label="Pro forma rent / unit" value={subject.unitRentProforma != null ? money(subject.unitRentProforma, 0) : "—"} sub="per month, from the asset mix" />
              </>
            ) : (
              <>
                <Tile label="In-place $/SF/yr" value={subject.currentPsf != null ? money(subject.currentPsf, 2) : "—"} sub={rentSeg ? `subject ${rentSeg.label} rows` : "from the asset mix"} />
                <Tile label="Pro forma $/SF/yr" value={subject.proformaPsf != null ? money(subject.proformaPsf, 2) : "—"} sub={rentSeg ? `subject ${rentSeg.label} rows` : "from the asset mix"} />
              </>
            )}
            <Tile label="Comps vs in-place" value={rs.psfAvg != null && subject.currentPsf != null ? signed((diffPct(rs.psfAvg, subject.currentPsf) as number) * 100) : "—"} sub="avg rent comp vs subject" />
          </div>
          <Bars rows={rentPoints} refs={rentRefs} color={RENT_COLOR} fmt={(n) => money(n, 2)} empty="Add rent comps with a rent $/SF to see them here." limit={showMap ? 14 : 10} />
          <ByType side="rent" saleSegs={saleSegs} rentSegs={rentSegs} sales={allSales} rents={allRents} uw={uw} scope={scope} saleKey={saleSeg?.key ?? "all"} rentKey={rentSeg?.key ?? "all"} pickSale={setSaleKey} pickRent={setRentKey} />
        </section>
      </div>

      {compare.length > 0 && (
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[520px] text-[12px]">
            <thead>
              <tr className="border-b border-oak-line text-left text-[11px] text-oak-sage">
                <th className="py-1.5 pr-3 font-semibold text-oak-ink">Subject against the comps</th>
                <th className="px-2 py-1 text-right font-semibold">Subject</th>
                <th className="px-2 py-1 text-right font-semibold">Comps avg</th>
                <th className="py-1 pl-2 text-right font-semibold">Difference</th>
              </tr>
            </thead>
            <tbody>
              {compare.map((r) => (
                <tr key={r.metric} className="border-b border-oak-line/60">
                  <td className="py-1.5 pr-3 text-oak-ink">{r.metric}</td>
                  <td className="px-2 py-1.5 text-right tabular-nums">{r.subject}</td>
                  <td className="px-2 py-1.5 text-right tabular-nums">{r.comps}</td>
                  <td className="py-1.5 pl-2 text-right">
                    {r.diff == null ? "—" : <Delta value={r.diff * 100} lowerIsBetter={r.lowerIsBetter} text={r.metric.startsWith("Underwritten cap") ? signed(r.diff * 100, 0, " bps") : signed(r.diff * 100)} />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-6 border-t border-oak-line pt-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-[14px] font-semibold text-oak-ink">Submarket benchmarks (CoStar)</h4>
            <div className="text-[11px] text-oak-sagelight">Type in the figures from the CoStar submarket overview. Each one is set against the comps and the subject.</div>
          </div>
          <SmallButton onClick={addSub}>+ Add submarket</SmallButton>
        </div>
        {entries.length === 0 && (
          <div className="rounded-md border border-dashed border-oak-line px-3 py-4 text-center text-[12px] text-oak-sagelight">
            {all.length > 0 ? "No submarket is linked to this property yet." : "No submarket overview yet. Use + Add submarket."}
          </div>
        )}
        <div className="grid gap-3 xl:grid-cols-2">
          {entries.map((s) => (
            <SubmarketCard key={s.id} s={s} uw={uw} valid={valid} multi={multi} choices={choices} set={(patch) => setSub(s.id, patch)} remove={() => update((u) => ({ ...u, submarkets: (u.submarkets ?? []).filter((x) => x.id !== s.id) }))} />
          ))}
        </div>
      </div>
    </Card>
  );
}

function Field({ label: l, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="block truncate text-[10px] font-semibold uppercase tracking-wide text-oak-sage">{l}</span>
      {children}
    </label>
  );
}

interface CardProps {
  s: SubmarketStat;
  uw: Underwriting;
  valid: ReadonlySet<string>;
  multi: boolean;
  choices: ReturnType<typeof buildPropertyChoices>;
  set: (patch: Partial<SubmarketStat>) => void;
  remove: () => void;
}

function SubmarketCard({ s, uw, valid, multi, choices, set, remove }: CardProps) {
  // What this entry is read against: the comps of its property (or all), narrowed to its property type when it names one.
  const link = compLink(s, valid);
  const scope = link ? { property: link, valid } : undefined;
  const typed = <T extends { type: string }>(cs: T[]) => (s.assetType && cs.some((c) => c.type === s.assetType) ? cs.filter((c) => c.type === s.assetType) : cs);
  const ss = saleStats(typed(saleCompsIn(uw, scope)));
  const rs = rentStats(typed(rentCompsIn(uw, scope)));
  const subj = subjectFigures(uw, scope);

  const chips: { text: string; tone: "good" | "bad" | "neutral" }[] = [];
  if (s.vacancyPct > 0) {
    const d = uw.current.vacancyPct - s.vacancyPct;
    chips.push({ text: `Vacancy: underwritten ${pct1(uw.current.vacancyPct)} vs submarket ${pct1(s.vacancyPct)} (${signed(d, 1, " pts")})`, tone: d < -0.05 ? "bad" : d > 0.05 ? "good" : "neutral" });
  }
  if (s.askingRentPsf > 0) {
    if (rs.psfAvg != null) chips.push({ text: `Rent comps avg ${money(rs.psfAvg, 2)} vs asking ${money(s.askingRentPsf, 2)} (${signed((diffPct(rs.psfAvg, s.askingRentPsf) as number) * 100)})`, tone: "neutral" });
    if (subj.currentPsf != null) chips.push({ text: `In-place rent ${money(subj.currentPsf, 2)} vs asking ${money(s.askingRentPsf, 2)} (${signed((diffPct(subj.currentPsf, s.askingRentPsf) as number) * 100)})`, tone: "neutral" });
    if (subj.proformaPsf != null) chips.push({ text: `Pro forma rent ${money(subj.proformaPsf, 2)} vs asking ${money(s.askingRentPsf, 2)} (${signed((diffPct(subj.proformaPsf, s.askingRentPsf) as number) * 100)})`, tone: subj.proformaPsf > s.askingRentPsf * 1.05 ? "bad" : "neutral" });
  }
  if (s.capRatePct > 0) {
    if (ss.capAvg != null) chips.push({ text: `Sale comps cap ${pct1(ss.capAvg, 2)} vs market ${pct1(s.capRatePct, 2)} (${signed((ss.capAvg - s.capRatePct) * 100, 0, " bps")})`, tone: "neutral" });
    if (uw.capRateCurrent > 0) chips.push({ text: `Underwritten cap ${pct1(uw.capRateCurrent, 2)} vs market ${pct1(s.capRatePct, 2)} (${signed((uw.capRateCurrent - s.capRatePct) * 100, 0, " bps")})`, tone: uw.capRateCurrent < s.capRatePct - 0.05 ? "bad" : "neutral" });
  }
  if (s.salePsf > 0 && ss.psfAvg != null) chips.push({ text: `Sale comps avg ${money(ss.psfAvg, 0)}/SF vs market ${money(s.salePsf, 0)}/SF (${signed((diffPct(ss.psfAvg, s.salePsf) as number) * 100)})`, tone: "neutral" });

  const tone = { good: "bg-green-50 text-green-800 border-green-200", bad: "bg-amber-50 text-amber-800 border-amber-200", neutral: "bg-foreground/[0.03] text-oak-ink border-oak-line" } as const;

  return (
    <div className="rounded-lg border border-oak-line bg-card p-3">
      <div className="mb-2 flex items-start gap-2">
        <div className="group relative min-w-0 flex-1">
          <TextField ariaLabel="Submarket name" className={`!text-[13px] font-semibold ${multi ? "pr-6" : ""}`} placeholder="Submarket name, for example Downtown Dallas" value={s.name} onChange={(name) => set({ name })} />
          {multi && <PropertyLink value={link} choices={choices} onChange={(addressId) => set({ addressId })} />}
        </div>
        <SmallButton danger title="Remove" onClick={remove}>
          ×
        </SmallButton>
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-4">
        <Field label="Property type">
          <select
            aria-label="Submarket property type"
            value={s.assetType}
            onChange={(e) => set({ assetType: e.target.value })}
            className="w-full rounded border border-transparent bg-transparent px-1.5 py-1 text-[13px] text-oak-ink hover:border-oak-line focus:border-oak-sage focus:bg-card focus:outline-none"
          >
            <option value="">Any type</option>
            {ASSET_CLASSES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Period">
          <TextField ariaLabel="Period" placeholder="Q3 2026" value={s.period} onChange={(period) => set({ period })} />
        </Field>
        <Field label="Vacancy %">
          <NumField ariaLabel="Vacancy rate" suffix="%" decimals={2} value={s.vacancyPct} onChange={(vacancyPct) => set({ vacancyPct })} />
        </Field>
        <Field label="Asking rent $/SF/yr">
          <NumField ariaLabel="Asking rent per SF per year" prefix="$" decimals={2} value={s.askingRentPsf} onChange={(askingRentPsf) => set({ askingRentPsf })} />
        </Field>
        <Field label="Rent growth YoY">
          <NumField ariaLabel="Rent growth" suffix="%" decimals={2} value={s.rentGrowthPct} onChange={(rentGrowthPct) => set({ rentGrowthPct })} />
        </Field>
        <Field label="Market cap rate">
          <NumField ariaLabel="Market cap rate" suffix="%" decimals={2} value={s.capRatePct} onChange={(capRatePct) => set({ capRatePct })} />
        </Field>
        <Field label="Sale price $/SF">
          <NumField ariaLabel="Market sale price per SF" prefix="$" value={s.salePsf} onChange={(salePsf) => set({ salePsf })} />
        </Field>
        <Field label="Inventory SF">
          <NumField ariaLabel="Inventory" value={s.inventory} onChange={(inventory) => set({ inventory })} />
        </Field>
        <Field label="Net absorption SF">
          <NumField ariaLabel="Net absorption" value={s.netAbsorption} onChange={(netAbsorption) => set({ netAbsorption })} />
        </Field>
        <Field label="Under construction SF">
          <NumField ariaLabel="Under construction" value={s.underConstruction} onChange={(underConstruction) => set({ underConstruction })} />
        </Field>
        <div className="col-span-2">
          <Field label="Note">
            <TextField ariaLabel="Submarket note" placeholder="Source report, date pulled..." value={s.note} onChange={(note) => set({ note })} />
          </Field>
        </div>
      </div>
      {chips.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {chips.map((c) => (
            <span key={c.text} className={`rounded-full border px-2.5 py-0.5 text-[11px] ${tone[c.tone]}`}>
              {c.text}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}


// Every comp type side by side: what each type's comps say, and (for rent) the subject's own rows of that type against them.
function ByType({ side, saleSegs, rentSegs, sales, rents, uw, scope, saleKey, rentKey, pickSale, pickRent }: {
  side: "sale" | "rent";
  saleSegs: CompSegment[];
  rentSegs: CompSegment[];
  sales: import("../../utils/underwriting").SaleComp[];
  rents: import("../../utils/underwriting").RentComp[];
  uw: Underwriting;
  scope: { property: string; valid: ReadonlySet<string> } | undefined;
  saleKey: string;
  rentKey: string;
  pickSale: (k: string) => void;
  pickRent: (k: string) => void;
}) {
  if ((side === "sale" ? saleSegs : rentSegs).length < 2) return null;
  const allSale = saleStats(sales);
  const allRent = rentStats(rents);
  const th = "px-2 py-1 text-right font-semibold";
  const row = (active: boolean) => `cursor-pointer border-b border-oak-line/60 hover:bg-foreground/[0.03] ${active ? "bg-oak-gold/10" : ""}`;
  return (
    <div className="mt-5 border-t border-oak-line/70 pt-4">
      {side === "sale" && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[440px] text-[12px]">
            <caption className="mb-1 text-left text-[13px] font-semibold text-oak-ink">Sale comps by type</caption>
            <thead>
              <tr className="border-b border-oak-line text-left text-[11px] text-oak-sage">
                <th className="py-1.5 pr-3 font-semibold">Type</th>
                <th className={th}>Comps</th>
                <th className={th}>Avg $/SF</th>
                <th className={th}>vs all</th>
                <th className={th}>Avg cap</th>
                <th className="py-1 pl-2 text-right font-semibold">Avg $/unit</th>
              </tr>
            </thead>
            <tbody>
              {saleSegs.map((sg) => {
                const st = saleStats(sales.filter((c) => inSegment(c, sg)));
                const d = diffPct(st.psfAvg, allSale.psfAvg);
                return (
                  <tr key={sg.key} className={row(saleKey === sg.key)} onClick={() => pickSale(saleKey === sg.key ? "all" : sg.key)}>
                    <td className="py-1.5 pr-3 font-medium text-oak-ink">{sg.label}</td>
                    <td className="px-2 py-1.5 text-right tabular-nums">{st.n}</td>
                    <td className="px-2 py-1.5 text-right tabular-nums">{st.psfAvg != null ? money(st.psfAvg, 0) : "—"}</td>
                    <td className="px-2 py-1.5 text-right">{d != null ? <Delta value={d * 100} /> : "—"}</td>
                    <td className="px-2 py-1.5 text-right tabular-nums">{pct1(st.capAvg, 2)}</td>
                    <td className="py-1.5 pl-2 text-right tabular-nums">{st.perUnitAvg != null ? money(st.perUnitAvg, 0) : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {side === "rent" && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-[12px]">
            <caption className="mb-1 text-left text-[13px] font-semibold text-oak-ink">Rent comps by type</caption>
            <thead>
              <tr className="border-b border-oak-line text-left text-[11px] text-oak-sage">
                <th className="py-1.5 pr-3 font-semibold">Type</th>
                <th className={th}>Comps</th>
                <th className={th}>Avg $/SF/yr</th>
                <th className={th}>Avg $/MO</th>
                <th className={th}>Subject in place</th>
                <th className={th}>Pro forma</th>
                <th className="py-1 pl-2 text-right font-semibold">Pro forma vs comps</th>
              </tr>
            </thead>
            <tbody>
              {rentSegs.map((sg) => {
                const cs = rents.filter((c) => inSegment(c, sg));
                const st = rentStats(cs);
                const subj = subjectSegment(uw, scope, sg);
                // Units (apartments, rooms) read per unit per month; space (suites, SF) reads per SF per year.
                const perUnit = comparesPerUnit(sg) && subj.units > 0 && subj.unitRentCurrent != null && st.moAvg != null;
                const subjCur = perUnit ? subj.unitRentCurrent : subj.currentPsf;
                const subjPro = perUnit ? subj.unitRentProforma : subj.proformaPsf;
                const comp = perUnit ? st.moAvg : st.psfAvg;
                const d = diffPct(subjPro ?? subjCur, comp);
                const f = (n: number | null) => (n == null ? "—" : perUnit ? `${money(n, 0)}/mo` : money(n, 2));
                return (
                  <tr key={sg.key} className={row(rentKey === sg.key)} onClick={() => pickRent(rentKey === sg.key ? "all" : sg.key)}>
                    <td className={`py-1.5 pr-3 text-oak-ink ${sg.subtype ? "pl-3" : "font-medium"}`}>{sg.subtype ? sg.subtype : sg.label}</td>
                    <td className="px-2 py-1.5 text-right tabular-nums">{st.n}</td>
                    <td className="px-2 py-1.5 text-right tabular-nums">{st.psfAvg != null ? money(st.psfAvg, 2) : "—"}</td>
                    <td className="px-2 py-1.5 text-right tabular-nums">{st.moAvg != null ? money(st.moAvg, 0) : "—"}</td>
                    <td className="px-2 py-1.5 text-right tabular-nums">{f(subjCur)}</td>
                    <td className="px-2 py-1.5 text-right tabular-nums">{f(subjPro)}</td>
                    <td className="py-1.5 pl-2 text-right">{d != null ? <Delta value={d * 100} lowerIsBetter /> : "—"}</td>
                  </tr>
                );
              })}
              <tr className="text-[11px] text-oak-sagelight">
                <td className="py-1.5 pr-3">All rent comps</td>
                <td className="px-2 py-1.5 text-right tabular-nums">{allRent.n}</td>
                <td className="px-2 py-1.5 text-right tabular-nums">{allRent.psfAvg != null ? money(allRent.psfAvg, 2) : "—"}</td>
                <td className="px-2 py-1.5 text-right tabular-nums">{allRent.moAvg != null ? money(allRent.moAvg, 0) : "—"}</td>
                <td colSpan={3} className="py-1.5 pl-2 text-right">Click a row to filter this column</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
