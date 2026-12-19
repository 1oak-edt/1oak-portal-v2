import { useEffect, useMemo, useRef, useState } from "react";
import { usableSale } from "../../utils/compStats";
import type { SaleComp } from "../../utils/underwriting";
import { money } from "../../utils/underwritingFormat";

// Pricing map: every sale comp as a dot at its cap rate (x) and price per SF (y), coloured by asset type, with the subject
// placed at our underwritten cap and its purchase (or concluded) $/SF. Lower and to the right is cheaper money per SF and
// a higher yield; up and to the left is priced richer. The dashed rules are the comp average $/SF and our cap rate.
//
// Colours: three validated categorical slots (dataviz validator, all pairs, light on #fff and dark on #191f10), set in
// index.css as --viz-1..3. A scatter caps at three hues; a fourth type and beyond fold into "Other" in neutral grey.
// A type keeps its colour whichever filter is on, because the order comes from every comp, not the ones in view.

const SLOTS = ["var(--viz-1)", "var(--viz-2)", "var(--viz-3)"];
const OTHER = "var(--viz-other)";
const H = 236;
const M = { l: 50, r: 14, t: 18, b: 30 };

interface Pt {
  c: SaleComp;
  x: number; // cap rate %
  y: number; // $/SF
}

function niceStep(span: number, target: number) {
  const raw = span / Math.max(1, target);
  const mag = 10 ** Math.floor(Math.log10(raw));
  const n = raw / mag;
  return (n >= 5 ? 10 : n >= 2 ? 5 : n >= 1 ? 2 : 1) * mag;
}
function ticks(lo: number, hi: number, target: number) {
  const step = niceStep(hi - lo, target);
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(Number(v.toFixed(6)));
  return { out, step };
}

export function CompScatter({ comps, allComps, subjectCap, subjectPsf, subjectLabel, avgPsf }: {
  comps: SaleComp[]; // in view (after the type filter)
  allComps: SaleComp[]; // every comp, for a stable colour per type
  subjectCap: number | null;
  subjectPsf: number | null;
  subjectLabel: string;
  avgPsf: number | null;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(520);
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Fixed type order from all comps: most common first, ties by name.
  const typeColor = useMemo(() => {
    const count = new Map<string, number>();
    for (const c of allComps) if (c.type) count.set(c.type, (count.get(c.type) ?? 0) + 1);
    const order = [...count.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([t]) => t);
    const m = new Map<string, string>();
    order.forEach((t, i) => m.set(t, order.length > 3 && i >= 2 ? OTHER : SLOTS[i]));
    return { m, folded: order.length > 3 ? order.slice(2) : [] };
  }, [allComps]);
  const colorOf = (t: string) => typeColor.m.get(t) ?? OTHER;

  const usable = comps.filter(usableSale);
  const pts: Pt[] = usable.filter((c) => c.capRate > 0).map((c) => ({ c, x: c.capRate, y: c.price / c.sf }));
  const missingCap = usable.length - pts.length;

  if (pts.length < 2) {
    return <div className="rounded-lg border border-dashed border-oak-line px-3 py-6 text-center text-[12px] text-oak-sagelight">The pricing map needs at least two sale comps with a price, SF and cap rate.</div>;
  }

  const subj = subjectCap != null && subjectCap > 0 && subjectPsf != null && subjectPsf > 0 ? { x: subjectCap, y: subjectPsf } : null;
  const xs = [...pts.map((p) => p.x), ...(subj ? [subj.x] : [])];
  const ys = [...pts.map((p) => p.y), ...(subj ? [subj.y] : []), ...(avgPsf ? [avgPsf] : [])];
  const xPad = Math.max(0.25, (Math.max(...xs) - Math.min(...xs)) * 0.08);
  const yPad = Math.max(10, (Math.max(...ys) - Math.min(...ys)) * 0.08);
  const xt = ticks(Math.min(...xs) - xPad, Math.max(...xs) + xPad, Math.max(3, Math.floor(w / 90)));
  const yt = ticks(Math.max(0, Math.min(...ys) - yPad), Math.max(...ys) + yPad, 4);
  const x0 = Math.min(xt.out[0], Math.min(...xs) - xPad), x1 = Math.max(xt.out[xt.out.length - 1], Math.max(...xs) + xPad);
  const y0 = Math.min(yt.out[0], Math.max(0, Math.min(...ys) - yPad)), y1 = Math.max(yt.out[yt.out.length - 1], Math.max(...ys) + yPad);
  const pw = w - M.l - M.r, ph = H - M.t - M.b;
  const sx = (v: number) => M.l + ((v - x0) / (x1 - x0)) * pw;
  const sy = (v: number) => M.t + ph - ((v - y0) / (y1 - y0)) * ph;

  // Hover: the nearest dot within reach of the pointer, so the target is bigger than the 10px mark.
  const onMove = (e: React.PointerEvent<SVGRectElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - r.left + M.l, my = e.clientY - r.top + M.t;
    let best = -1, bd = 18 * 18;
    pts.forEach((p, i) => {
      const d = (sx(p.x) - mx) ** 2 + (sy(p.y) - my) ** 2;
      if (d < bd) { bd = d; best = i; }
    });
    setHover(best >= 0 ? best : null);
  };
  const hp = hover != null ? pts[hover] : null;

  const legendTypes = [...new Set(pts.map((p) => p.c.type))].sort((a, b) => [...typeColor.m.keys()].indexOf(a) - [...typeColor.m.keys()].indexOf(b));
  const legend: { label: string; color: string; n: number }[] = [];
  for (const t of legendTypes) {
    const col = colorOf(t);
    const label = col === OTHER ? "Other" : t;
    const ex = legend.find((l) => l.label === label);
    const n = pts.filter((p) => p.c.type === t).length;
    if (ex) ex.n += n; else legend.push({ label, color: col, n });
  }

  return (
    <div className="viz-scatter">
      <div className="mb-1.5 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[11px] text-oak-sage">
        {legend.map((l) => (
          <span key={l.label} className="inline-flex items-center gap-1.5" title={l.label === "Other" ? typeColor.folded.join(", ") : undefined}>
            <svg width="10" height="10" aria-hidden><circle cx="5" cy="5" r="4.5" fill={l.color} /></svg>
            {l.label} <span className="tabular-nums text-oak-sagelight">{l.n}</span>
          </span>
        ))}
        {subj && (
          <span className="inline-flex items-center gap-1.5">
            <svg width="12" height="12" aria-hidden><rect x="2.5" y="2.5" width="7" height="7" transform="rotate(45 6 6)" fill="var(--foreground)" /></svg>
            {subjectLabel}
          </span>
        )}
        {avgPsf != null && (
          <span className="inline-flex items-center gap-1.5">
            <svg width="14" height="6" aria-hidden><line x1="0" x2="14" y1="3" y2="3" stroke="var(--foreground)" strokeOpacity=".55" strokeWidth="1.5" strokeDasharray="3 2" /></svg>
            Comp avg $/SF
          </span>
        )}
      </div>
      <div ref={wrap} className="relative">
        <svg width={w} height={H} role="img" aria-label={`Sale comps by cap rate and price per SF, ${pts.length} comps${subj ? ", with the subject marked" : ""}`} className="block overflow-visible">
          {/* Recessive grid and axes */}
          {yt.out.map((v) => (
            <g key={`y${v}`}>
              <line x1={M.l} x2={w - M.r} y1={sy(v)} y2={sy(v)} stroke="var(--border)" strokeWidth="1" />
              <text x={M.l - 8} y={sy(v)} dy="0.32em" textAnchor="end" className="fill-oak-sagelight text-[10px] tabular-nums">{money(v, 0)}</text>
            </g>
          ))}
          {xt.out.map((v) => (
            <text key={`x${v}`} x={sx(v)} y={H - M.b + 16} textAnchor="middle" className="fill-oak-sagelight text-[10px] tabular-nums">{`${v.toFixed(xt.step < 0.5 ? 2 : xt.step < 1 ? 1 : 0)}%`}</text>
          ))}
          {/* Axis captions carry the reading guide, outside the plot so they never sit on a dot */}
          <text x={w - M.r} y={H - 2} textAnchor="end" className="fill-oak-sage text-[10px]">Cap rate: higher yield →</text>
          <text x={4} y={M.t - 4} className="fill-oak-sage text-[10px]">$/SF: priced richer ↑</text>

          {/* Reference rules: comp average $/SF, and our underwritten cap */}
          {avgPsf != null && <line x1={M.l} x2={w - M.r} y1={sy(avgPsf)} y2={sy(avgPsf)} stroke="var(--foreground)" strokeOpacity=".55" strokeWidth="1.5" strokeDasharray="4 3" />}
          {subj && (
            <>
              <line x1={sx(subj.x)} x2={sx(subj.x)} y1={M.t} y2={M.t + ph} stroke="var(--foreground)" strokeOpacity=".3" strokeWidth="1" strokeDasharray="2 3" />
              <line x1={M.l} x2={w - M.r} y1={sy(subj.y)} y2={sy(subj.y)} stroke="var(--foreground)" strokeOpacity=".3" strokeWidth="1" strokeDasharray="2 3" />
            </>
          )}

          {/* Comps: 10px dots with a 2px surface ring so overlaps stay legible */}
          {pts.map((p, i) => (
            <circle key={p.c.id} cx={sx(p.x)} cy={sy(p.y)} r={hover === i ? 6.5 : 5} fill={colorOf(p.c.type)} stroke="var(--card)" strokeWidth="2" opacity={hover != null && hover !== i ? 0.45 : 1} />
          ))}

          {/* Subject: a diamond in ink, labelled directly */}
          {subj && (
            <g>
              <rect x={sx(subj.x) - 5.5} y={sy(subj.y) - 5.5} width="11" height="11" transform={`rotate(45 ${sx(subj.x)} ${sy(subj.y)})`} fill="var(--foreground)" stroke="var(--card)" strokeWidth="2" />
              <text x={sx(subj.x) + (sx(subj.x) > w - 140 ? -11 : 11)} y={sy(subj.y)} dy="0.32em" textAnchor={sx(subj.x) > w - 140 ? "end" : "start"} className="fill-foreground text-[11px] font-semibold">
                Subject {money(subj.y, 0)} · {subj.x.toFixed(2)}%
              </text>
            </g>
          )}

          <rect x={M.l} y={M.t} width={pw} height={ph} fill="transparent" onPointerMove={onMove} onPointerLeave={() => setHover(null)} />
        </svg>
        {hp && (
          <div
            className="pointer-events-none absolute z-10 min-w-[170px] rounded-md border border-oak-line bg-card px-2.5 py-1.5 text-[11px] shadow-pop"
            style={{ left: Math.min(Math.max(sx(hp.x) - 85, 0), w - 180), top: sy(hp.y) > H / 2 ? sy(hp.y) - 92 : sy(hp.y) + 12 }}
          >
            <div className="flex items-center gap-1.5 font-semibold text-oak-ink">
              <svg width="8" height="8" aria-hidden><circle cx="4" cy="4" r="4" fill={colorOf(hp.c.type)} /></svg>
              <span className="truncate">{hp.c.address || "Comp"}</span>
            </div>
            <div className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-oak-sage">
              <span>Type</span><span className="text-right text-oak-ink">{hp.c.type}</span>
              <span>$/SF</span><span className="text-right tabular-nums text-oak-ink">{money(hp.y, 0)}{avgPsf ? <span className="text-oak-sagelight"> ({hp.y >= avgPsf ? "+" : "−"}{Math.abs(((hp.y - avgPsf) / avgPsf) * 100).toFixed(0)}% vs avg)</span> : null}</span>
              <span>Cap rate</span><span className="text-right tabular-nums text-oak-ink">{hp.x.toFixed(2)}%</span>
              <span>Price</span><span className="text-right tabular-nums text-oak-ink">{money(hp.c.price)}</span>
            </div>
          </div>
        )}
      </div>
      {missingCap > 0 && <div className="mt-1 text-right text-[11px] text-oak-sagelight">{missingCap} comp{missingCap === 1 ? "" : "s"} without a cap rate not plotted</div>}
    </div>
  );
}
