import { useState } from "react";
import type { Lead, PropertyAddress } from "../../types";
import { addressName, mainAddressLine } from "../../utils/addresses";
import { MAIN_PROPERTY } from "../../utils/underwriting";

// A subject property a comp or a submarket entry can be linked to. Main is 1; additional addresses are 2, 3... in the
// order they were added. A link of "main", an address id, or nothing (every property).
export interface PropertyChoice {
  id: string; // MAIN_PROPERTY or an address id
  number: number;
  label: string;
}

export function buildPropertyChoices(lead: Lead, addresses: PropertyAddress[]): PropertyChoice[] {
  return [
    { id: MAIN_PROPERTY, number: 1, label: mainAddressLine(lead) || "Main address" },
    ...addresses.map((a, i) => ({ id: a.id, number: i + 2, label: addressName(a, i) })),
  ];
}

// A small badge on the right edge of a text box, over the box so it takes no room of its own. Only used when the deal
// has more than one property: the number is the property the row applies to, and a faint + appears on hover for rows that
// apply to all of them. The parent of the box needs the `group relative` classes.
export function PropertyLink({ value, choices, onChange }: { value?: string | null; choices: PropertyChoice[]; onChange: (id: string | undefined) => void }) {
  const [at, setAt] = useState<{ top: number; left: number } | null>(null);
  const current = choices.find((c) => c.id === value);
  return (
    <>
      <button
        type="button"
        aria-label={current ? `Applies to property ${current.number}. Change` : "Applies to every property. Link to one property"}
        title={current ? `Property ${current.number}: ${current.label}` : "Link to a property"}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setAt({ top: r.bottom + 4, left: Math.max(8, Math.min(r.right - 260, window.innerWidth - 268)) });
        }}
        className={`absolute right-1 top-1/2 flex h-4 min-w-4 -translate-y-1/2 items-center justify-center rounded-full px-1 text-[10px] font-semibold leading-none ${
          current
            ? "bg-oak-dark text-oak-cream"
            : "border border-oak-line bg-card text-oak-sagelight opacity-0 hover:text-oak-ink focus:opacity-100 group-focus-within:opacity-100 group-hover:opacity-100"
        }`}
      >
        {current ? current.number : "+"}
      </button>
      {at && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setAt(null)} />
          <div role="menu" className="fixed z-50 w-[260px] rounded-md border border-oak-line bg-card p-1.5 shadow-pop" style={{ top: at.top, left: at.left }}>
            <div className="px-2 pb-1 pt-0.5 text-[10px] font-semibold uppercase tracking-wide text-oak-sage">Applies to</div>
            {[{ id: undefined as string | undefined, number: 0, label: "Every property" }, ...choices].map((c) => {
              const on = (c.id ?? null) === (current?.id ?? null);
              return (
                <button
                  key={c.id ?? "all"}
                  type="button"
                  role="menuitemradio"
                  aria-checked={on}
                  onClick={() => {
                    onChange(c.id);
                    setAt(null);
                  }}
                  className={`flex w-full items-start gap-2 rounded px-2 py-1.5 text-left text-[12px] hover:bg-foreground/[0.04] ${on ? "font-semibold text-oak-ink" : "text-oak-ink"}`}
                >
                  <span className={`mt-px flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] ${c.number ? "bg-oak-dark text-oak-cream" : "border border-oak-line text-oak-sagelight"}`}>{c.number || "•"}</span>
                  <span className="min-w-0 flex-1 break-words">{c.label}</span>
                  {on && <span aria-hidden>✓</span>}
                </button>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
