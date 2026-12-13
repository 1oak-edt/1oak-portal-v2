import type { PropertyFacts } from "../../utils/addresses";

// "Built 1985 · Renovated 2018 · 12,000 SF" for a property, shown next to its address. Years are entered on the Overview
// page; SF is the total of the property's rows in Asset Type & Mix. Shows nothing when none of them is known.
export function PropertyFactsLine({ facts, className = "" }: { facts?: PropertyFacts; className?: string }) {
  if (!facts) return null;
  const parts = [
    facts.yearBuilt ? { k: "Built", v: String(facts.yearBuilt) } : null,
    facts.yearRenovated ? { k: "Renovated", v: String(facts.yearRenovated) } : null,
    facts.sf > 0 ? { k: "", v: `${Math.round(facts.sf).toLocaleString()} SF` } : null,
  ].filter((x): x is { k: string; v: string } => x !== null);
  if (parts.length === 0) return null;
  return (
    <span className={`inline-flex shrink-0 flex-wrap items-center gap-1 ${className}`}>
      {parts.map((p) => (
        <span key={p.k || "sf"} className="whitespace-nowrap rounded-full border border-oak-line bg-card px-2 py-0.5 text-[11px] font-medium tabular-nums text-oak-sage">
          {p.k && <span className="font-normal text-oak-sagelight">{p.k} </span>}
          {p.v}
        </span>
      ))}
    </span>
  );
}
