import { useEffect, useState } from "react";
import type { PropertyAddress } from "../types";

const parseYear = (raw: string): number | undefined => {
  const n = Number(raw.trim());
  return raw.trim() !== "" && Number.isInteger(n) && n >= 1700 && n <= 2100 ? n : undefined;
};

// Street / city / state inputs for one additional address (and, when asked, its year built and year renovated). Typing
// stays local; the change is saved when focus leaves a field, and only if something actually changed.
export function AddressFields({
  value,
  onCommit,
  inputClass,
  stacked = false,
  showYears = false,
}: {
  value: PropertyAddress;
  onCommit: (next: PropertyAddress) => void;
  inputClass: string;
  // stacked: street on its own line, then city and state (for narrow forms). Otherwise everything sits in one row.
  stacked?: boolean;
  showYears?: boolean;
}) {
  const [draft, setDraft] = useState(value);
  const [built, setBuilt] = useState(value.year_built ? String(value.year_built) : "");
  const [renovated, setRenovated] = useState(value.year_renovated ? String(value.year_renovated) : "");
  useEffect(() => {
    setDraft(value);
  }, [value.address, value.city, value.state]);
  useEffect(() => {
    setBuilt(value.year_built ? String(value.year_built) : "");
    setRenovated(value.year_renovated ? String(value.year_renovated) : "");
  }, [value.year_built, value.year_renovated]);

  function commit() {
    if (draft.address === value.address && draft.city === value.city && draft.state === value.state) return;
    onCommit({ ...draft, year_built: value.year_built, year_renovated: value.year_renovated });
  }
  // A year that isn't a plain 4-digit year is put back to what was saved rather than stored.
  function commitYears() {
    const b = parseYear(built);
    const r = parseYear(renovated);
    setBuilt(b ? String(b) : "");
    setRenovated(r ? String(r) : "");
    if (b === value.year_built && r === value.year_renovated) return;
    const { year_built: _b, year_renovated: _r, ...rest } = value;
    onCommit({ ...rest, ...(b ? { year_built: b } : {}), ...(r ? { year_renovated: r } : {}) });
  }
  const field = (key: "address" | "city" | "state", placeholder: string, label: string, widthClass: string) => (
    <input
      aria-label={label}
      placeholder={placeholder}
      className={`${inputClass} ${widthClass}`}
      value={draft[key]}
      onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))}
      onBlur={commit}
    />
  );
  const yearField = (label: string, val: string, set: (v: string) => void) => (
    <input
      aria-label={label}
      placeholder={label}
      inputMode="numeric"
      maxLength={4}
      className={inputClass}
      value={val}
      onChange={(e) => set(e.target.value.replace(/[^0-9]/g, ""))}
      onBlur={commitYears}
    />
  );

  if (stacked) {
    return (
      <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_88px] gap-2">
        {field("address", "Street address", "Street address", "col-span-2")}
        {field("city", "City", "City", "")}
        {field("state", "State", "State", "")}
        {showYears && (
          <div className="col-span-2 grid grid-cols-2 gap-2">
            {yearField("Year Built", built, setBuilt)}
            {yearField("Year Renovated", renovated, setRenovated)}
          </div>
        )}
      </div>
    );
  }
  return (
    <div className="flex min-w-0 flex-1 flex-wrap gap-2">
      {field("address", "Street address", "Street address", "min-w-[220px] flex-[3]")}
      {field("city", "City", "City", "min-w-[120px] flex-[1.4]")}
      {field("state", "State", "State", "w-[88px] flex-none")}
    </div>
  );
}
