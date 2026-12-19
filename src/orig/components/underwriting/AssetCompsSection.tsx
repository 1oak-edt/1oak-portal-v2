import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Fragment, useMemo, useState, type ReactNode } from "react";
import { ASSET_CLASSES, type Lead, type PropertyAddress } from "../../types";
import { addressName, MAIN_PIN_ID, mainAddressLine, newAddress, propertyFacts, type PropertyFacts } from "../../utils/addresses";
import {
  LEASE_TYPES,
  newMixRow,
  rowAddressKey,
  rowAnnualRent,
  rowMonthlyRent,
  calcSubtypeStats,
  patchRentComp,
  rentPsfFor,
  rentMonthly,
  rowTotalSf,
  salePricePerUnit,
  switchRentBasis,
  uid,
  rowProperty,
  type AssetMixRow,
  type PropertyScope,
  type RentComp,
  type SaleComp,
  type TypeStats,
  type Underwriting,
  type UwResult,
} from "../../utils/underwriting";
import { keepSubtype, subtypeOptions, subtypesFor } from "../../utils/assetSubtypes";
import { money, pct } from "../../utils/underwritingFormat";
import { CompsMap } from "./CompsMap";
import { PropertyFactsLine } from "./PropertyFactsLine";
import { buildPropertyChoices, PropertyLink, type PropertyChoice } from "./PropertyLink";
import { AddressFields } from "../AddressFields";
import { DeleteControl } from "../DeleteControl";
import { Card, NumField, SelectField, SmallButton, StatusPill, TextField, td, tdR, th, thR } from "./fields";

interface Props {
  uw: Underwriting;
  calc: UwResult;
  update: (fn: (u: Underwriting) => Underwriting) => void;
}

interface CompsCardProps extends Props {
  lead: Lead;
  addresses: PropertyAddress[];
}

interface MixProps extends Props {
  lead: Lead;
  addresses: PropertyAddress[];
  onAddressesChange: (next: PropertyAddress[]) => void;
  addressError: string | null;
}

interface MixGroup {
  id: string | null; // null is the main address
  name: string;
  address?: PropertyAddress;
  number: number; // 1 = main, 2.. = additional
  rows: AssetMixRow[];
}

// Sub-type drop-down for a row or comp. Greyed out for asset types that have no sub-types.
function SubtypeSelect({ type, value, onChange, ariaLabel, className = "" }: { type: string; value?: string; onChange: (v: string | undefined) => void; ariaLabel: string; className?: string }) {
  const options = subtypeOptions(type, value);
  if (options.length === 0) {
    return (
      <div className={`px-1.5 py-1 text-[12px] text-oak-sagelight ${className}`} title="This asset type has no sub-types">
        —
      </div>
    );
  }
  return (
    <select
      aria-label={ariaLabel}
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value || undefined)}
      className={`w-full rounded border border-transparent bg-transparent px-1.5 py-1 text-[13px] text-oak-ink hover:border-oak-line focus:border-oak-sage focus:bg-card focus:outline-none ${className}`}
    >
      <option value="">Select…</option>
      {options.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
  );
}

const num0 = (n: number) => (Number.isFinite(n) ? n : 0);

// Current rent per unit per month, or "V" for a vacant space. A vacant row collects nothing in place (its pro forma rent
// still counts), shows "Vacant", and typing a number again puts it back in occupancy.
function RentOrVacant({ row, onChange }: { row: AssetMixRow; onChange: (patch: Partial<AssetMixRow>) => void }) {
  const [focused, setFocused] = useState(false);
  const [text, setText] = useState("");
  const shown = row.vacant ? "Vacant" : row.currentRent ? `$${row.currentRent.toLocaleString(undefined, { maximumFractionDigits: 0 })}` : "";
  return (
    <input
      inputMode="text"
      aria-label="Current rent per unit per month, or V for vacant"
      title="Monthly rent per unit. Type V to mark the space vacant"
      placeholder="$0 or V"
      value={focused ? text : shown}
      onFocus={() => { setText(row.vacant ? "V" : row.currentRent ? String(row.currentRent) : ""); setFocused(true); }}
      onBlur={() => setFocused(false)}
      onChange={(e) => {
        const v = e.target.value;
        setText(v);
        if (/^\s*v(acant)?\s*$/i.test(v)) return onChange({ vacant: true, currentRent: 0 });
        const n = parseFloat(v.replace(/[$,\s]/g, ""));
        onChange({ vacant: false, currentRent: Number.isFinite(n) ? n : 0 });
      }}
      className={`w-full rounded border border-transparent bg-transparent px-1.5 py-1 text-right tabular-nums hover:border-oak-line focus:border-oak-sage focus:bg-card focus:outline-none ${row.vacant && !focused ? "font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300" : "text-oak-ink"}`}
    />
  );
}

const sumBy = (rows: AssetMixRow[], f: (r: AssetMixRow) => number) => rows.reduce((s, r) => s + (Number.isFinite(f(r)) ? f(r) : 0), 0);

export function AssetMixCard({ uw, calc, update, lead, addresses, onAddressesChange, addressError }: MixProps) {
  const multi = addresses.length > 0;
  const validIds = useMemo(() => new Set(addresses.map((a) => a.id)), [addresses]);

  // One table per address. Components stay one flat list in the saved model (so every total and every comp match
  // works as before); this just sorts them under the address they belong to.
  const groups = useMemo<MixGroup[]>(() => {
    const list: MixGroup[] = [
      { id: null, name: mainAddressLine(lead) || "Main address", number: 1, rows: [] },
      ...addresses.map((a, i) => ({ id: a.id, name: addressName(a, i), address: a, number: i + 2, rows: [] as AssetMixRow[] })),
    ];
    const byId = new Map(list.map((g) => [g.id, g]));
    for (const row of uw.mix) byId.get(rowAddressKey(row, validIds))!.rows.push(row);
    return list;
  }, [uw.mix, addresses, validIds, lead.property_address, lead.city, lead.state]);

  // Which table "Add component" at the top adds to. Falls back to the main address if that table is removed.
  const facts = useMemo(() => propertyFacts(lead, addresses, uw.mix), [lead.year_built, lead.year_renovated, addresses, uw.mix]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [leaseOpen, setLeaseOpen] = useState<string | null>(null); // the row whose lease dates are showing
  const active = groups.some((g) => g.id === activeId) ? activeId : null;

  const setRow = (id: string, patch: Partial<AssetMixRow>) =>
    update((u) => ({ ...u, mix: u.mix.map((m) => (m.id === id ? { ...m, ...patch } : m)) }));

  function addComponent(addressId: string | null) {
    update((u) => ({ ...u, mix: [...u.mix, newMixRow(ASSET_CLASSES[0], addressId)] }));
    setActiveId(addressId);
  }

  function addAddress() {
    const a = newAddress();
    onAddressesChange([...addresses, a]);
    // The new table starts with one component, like the main table does, so it is ready to fill in.
    update((u) => ({ ...u, mix: [...u.mix, newMixRow(lead.asset_class || ASSET_CLASSES[0], a.id)] }));
    setActiveId(a.id);
  }

  // Removing an address never deletes components: they move to the main address.
  function removeAddress(id: string) {
    onAddressesChange(addresses.filter((a) => a.id !== id));
    update((u) => ({
      ...u,
      mix: u.mix.map((m) => {
        if (m.addressId !== id) return m;
        const { addressId: _removed, ...rest } = m;
        return rest;
      }),
      // Comps linked to this property go back to applying to every property.
      saleComps: u.saleComps.map((c) => (c.addressId === id ? { ...c, addressId: undefined } : c)),
      rentComps: u.rentComps.map((c) => (c.addressId === id ? { ...c, addressId: undefined } : c)),
      submarkets: (u.submarkets ?? []).map((x) => (x.addressId === id ? { ...x, addressId: undefined } : x)),
    }));
    if (activeId === id) setActiveId(null);
  }

  function renderTable(g: MixGroup) {
    const rows = g.rows;
    const units = sumBy(rows, (r) => r.units);
    const sf = sumBy(rows, rowTotalSf);
    const cur = sumBy(rows, (r) => rowAnnualRent(r, "current"));
    const pro = sumBy(rows, (r) => rowAnnualRent(r, "proforma"));
    const curMo = sumBy(rows, (r) => rowMonthlyRent(r, "current"));
    const proMo = sumBy(rows, (r) => rowMonthlyRent(r, "proforma"));
    const vacant = rows.filter((r) => r.vacant).reduce((a, r) => a + num0(r.units), 0);
    // Sized and typed like the comp tables below (same width, 12px), so the mix reads as one page with them. Lease dates
    // sit behind the calendar button on each row; the unit / tenant note stays in view.
    return (
      <div className="overflow-x-auto [&_input]:text-[12px] [&_select]:text-[12px] [&_input]:py-0.5 [&_select]:py-0.5">
        <table className="w-full min-w-[1280px] table-fixed">
          <colgroup>
            {[118, 138, 66, 50, 72, 58, 96, 96, 92, 92, 100, 100, 0, 34, 28].map((wd, i) => (
              <col key={i} style={wd ? { width: wd } : undefined} />
            ))}
          </colgroup>
          <thead>
            <tr>
              <th className={cth}>Asset type</th>
              <th className={cth}>Sub-type</th>
              <th className={cthR}>SF / unit</th>
              <th className={cthR}>Units</th>
              <th className={cthR}>Total SF</th>
              <th className={cthR}>% of SF</th>
              <th className={cthR} title="Monthly rent per unit. Type V to mark the space vacant">Current / unit / mo</th>
              <th className={cthR}>Pro forma / unit / mo</th>
              <th className={cthR} title="Current rent per unit x units">Current monthly</th>
              <th className={cthR} title="Pro forma rent per unit x units">Pro forma monthly</th>
              <th className={cthR}>Current annual</th>
              <th className={cthR}>Pro forma annual</th>
              <th className={cth}>Unit / tenant</th>
              <th className={cth} title="Lease start and end">Lease</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={15} className="px-2 py-3 text-[12px] text-oak-sagelight">
                  No components at this address yet. Use “+ Add component”.
                </td>
              </tr>
            )}
            {rows.map((row) => {
              const totalSf = rowTotalSf(row);
              const open = leaseOpen === row.id;
              const hasLease = Boolean(row.leaseStart || row.leaseEnd);
              return (
                <Fragment key={row.id}>
                  <tr className={`border-t border-oak-line/60 ${row.vacant ? "bg-amber-500/[0.06]" : ""}`}>
                    <td className={ctd}>
                      <SelectField ariaLabel="Asset type" value={row.type} options={ASSET_CLASSES} onChange={(type) => setRow(row.id, { type, subtype: keepSubtype(type, row.subtype) })} />
                    </td>
                    <td className={ctd}>
                      <SubtypeSelect ariaLabel="Sub-type" type={row.type} value={row.subtype} onChange={(subtype) => setRow(row.id, { subtype })} />
                    </td>
                    <td className={ctd}>
                      <NumField ariaLabel="SF per unit" value={row.sf} onChange={(sf) => setRow(row.id, { sf })} />
                    </td>
                    <td className={ctd}>
                      <NumField ariaLabel="Units" value={row.units} onChange={(units) => setRow(row.id, { units })} />
                    </td>
                    <td className={ctdR}>{totalSf > 0 ? totalSf.toLocaleString() : "—"}</td>
                    <td className={ctdR}>{calc.subjectSf > 0 ? pct(totalSf / calc.subjectSf, 1) : "—"}</td>
                    <td className={ctd}>
                      <RentOrVacant row={row} onChange={(patch) => setRow(row.id, patch)} />
                    </td>
                    <td className={ctd}>
                      <NumField ariaLabel="Pro forma rent per unit per month" prefix="$" value={row.proformaRent} onChange={(proformaRent) => setRow(row.id, { proformaRent })} />
                    </td>
                    <td className={ctdR}>{row.vacant ? <span className="text-oak-sagelight">—</span> : rowMonthlyRent(row, "current") > 0 ? money(rowMonthlyRent(row, "current")) : "—"}</td>
                    <td className={ctdR}>{rowMonthlyRent(row, "proforma") > 0 ? money(rowMonthlyRent(row, "proforma")) : "—"}</td>
                    <td className={ctdR}>{row.vacant ? <span className="text-oak-sagelight">—</span> : rowAnnualRent(row, "current") > 0 ? money(rowAnnualRent(row, "current")) : "—"}</td>
                    <td className={ctdR}>{rowAnnualRent(row, "proforma") > 0 ? money(rowAnnualRent(row, "proforma")) : "—"}</td>
                    <td className={ctd}>
                      <TextField ariaLabel="Unit or tenant" placeholder="Unit 201, tenant..." value={row.description} onChange={(description) => setRow(row.id, { description })} />
                    </td>
                    <td className="px-0.5 text-center">
                      <button
                        type="button"
                        onClick={() => setLeaseOpen(open ? null : row.id)}
                        aria-expanded={open}
                        aria-label={open ? "Hide lease dates" : "Lease dates"}
                        title={hasLease ? `Lease ${row.leaseStart || "?"} to ${row.leaseEnd || "?"}` : "Add lease dates"}
                        className={`relative rounded-md p-1 ${open ? "bg-oak-sage/15 text-oak-sage" : hasLease ? "text-oak-sage hover:bg-foreground/[0.05]" : "text-oak-line hover:text-oak-sagelight"}`}
                      >
                        <svg width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
                          <rect x="3" y="4.5" width="14" height="12.5" rx="1.5" />
                          <path d="M3 8.5h14M7 2.5v4M13 2.5v4" strokeLinecap="round" />
                        </svg>
                        {hasLease && !open && <span className="absolute right-0 top-0 h-1.5 w-1.5 rounded-full bg-oak-emerald" />}
                      </button>
                    </td>
                    <td className="text-right">
                      {uw.mix.length > 1 && (
                        <SmallButton danger title="Remove" onClick={() => update((u) => ({ ...u, mix: u.mix.filter((m) => m.id !== row.id) }))}>
                          ×
                        </SmallButton>
                      )}
                    </td>
                  </tr>
                  {open && (
                    <tr className="bg-foreground/[0.02]">
                      <td colSpan={15} className="px-2 py-1.5">
                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-oak-sage">
                          <span className="font-semibold uppercase tracking-wide">Lease</span>
                          <label className="flex items-center gap-1.5">Start <TextField ariaLabel="Lease start date" type="date" className="w-[140px]" value={row.leaseStart} onChange={(leaseStart) => setRow(row.id, { leaseStart })} /></label>
                          <label className="flex items-center gap-1.5">End <TextField ariaLabel="Lease end date" type="date" className="w-[140px]" value={row.leaseEnd} onChange={(leaseEnd) => setRow(row.id, { leaseEnd })} /></label>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t border-oak-line font-semibold">
              <td className={ctd}>{multi ? "Subtotal" : "Total"}</td>
              <td className={`${ctd} text-[11px] font-normal text-oak-sage`}>{vacant > 0 ? `${vacant} vacant` : ""}</td>
              <td />
              <td className={ctdR}>{units.toLocaleString()}</td>
              <td className={ctdR}>{sf.toLocaleString()}</td>
              <td className={ctdR}>{calc.subjectSf > 0 ? pct(sf / calc.subjectSf, 1) : "—"}</td>
              <td />
              <td />
              <td className={ctdR}>{money(curMo)}</td>
              <td className={ctdR}>{money(proMo)}</td>
              <td className={ctdR}>{money(cur)}</td>
              <td className={ctdR}>{money(pro)}</td>
              <td colSpan={3} />
            </tr>
          </tfoot>
        </table>
      </div>
    );
  }

  return (
    <Card
      title="Asset Type & Mix"
      right={
        <div className="flex flex-wrap items-center justify-end gap-2">
          {multi && (
            <label className="flex items-center gap-1.5 text-[12px] text-oak-sage">
              <span className="whitespace-nowrap">Adding to</span>
              <select
                aria-label="Address to add components to"
                value={active ?? ""}
                onChange={(e) => setActiveId(e.target.value || null)}
                className="max-w-[260px] rounded-md border border-oak-line bg-card px-2 py-1 text-[12px] font-medium text-oak-ink focus:border-oak-sage focus:outline-none"
              >
                {groups.map((g) => (
                  <option key={g.id ?? "main"} value={g.id ?? ""}>
                    {g.number === 1 ? "Main: " : `${g.number}: `}
                    {g.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <SmallButton onClick={() => addComponent(active)}>+ Add component</SmallButton>
          <SmallButton onClick={addAddress}>+ Add address</SmallButton>
        </div>
      }
    >
      {addressError && <p className="mb-2 text-[12px] font-medium text-red-700">{addressError}</p>}

      {!multi ? (
        <>
          {(mainAddressLine(lead) || facts[MAIN_PIN_ID].yearBuilt || facts[MAIN_PIN_ID].yearRenovated) && (
            <div className="mb-2 flex flex-wrap items-center gap-2 text-[13px] font-medium text-oak-ink">
              <span className="min-w-0 truncate">{mainAddressLine(lead)}</span>
              <PropertyFactsLine facts={facts[MAIN_PIN_ID]} />
            </div>
          )}
          {renderTable(groups[0])}
        </>
      ) : (
        <div className="flex flex-col gap-4">
          {groups.map((g) => {
            const isActive = g.id === active;
            return (
              <div
                key={g.id ?? "main"}
                onFocusCapture={() => setActiveId(g.id)}
                onClick={() => setActiveId(g.id)}
                className={`rounded-lg border ${isActive ? "border-oak-sage ring-1 ring-oak-sage/40" : "border-oak-line"}`}
              >
                <div className="flex flex-wrap items-center gap-2 border-b border-oak-line bg-foreground/[0.02] px-3 py-2">
                  <span className="shrink-0 rounded-full bg-oak-dark px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-oak-cream">
                    {g.number === 1 ? "Main address" : `Address ${g.number}`}
                  </span>
                  {g.address ? (
                    <AddressFields
                      value={g.address}
                      inputClass="rounded-md border border-oak-line bg-card px-2.5 py-1.5 text-[13px] focus:border-oak-sage focus:outline-none"
                      onCommit={(next) => onAddressesChange(addresses.map((a) => (a.id === next.id ? next : a)))}
                    />
                  ) : (
                    <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-oak-ink">
                      {mainAddressLine(lead) || <span className="font-normal text-oak-sagelight">No address entered. Set it on Overview.</span>}
                    </span>
                  )}
                  <PropertyFactsLine facts={facts[g.id ?? MAIN_PIN_ID]} />
                  {isActive && <span className="text-[11px] font-semibold text-oak-sage">Selected</span>}
                  <SmallButton onClick={() => addComponent(g.id)}>+ Add component</SmallButton>
                  {g.id && <DeleteControl onDelete={async () => removeAddress(g.id!)} />}
                </div>
                {renderTable(g)}
              </div>
            );
          })}

          <div className="flex flex-wrap items-center gap-x-6 gap-y-1 rounded-md bg-oak-goldlight/40 px-3 py-2 text-[12px] font-semibold text-oak-ink">
            <span className="uppercase tracking-wide text-oak-sage">All {groups.length} addresses</span>
            <span>Units {calc.subjectUnits.toLocaleString()}</span>
            <span>Total SF {calc.subjectSf.toLocaleString()}</span>
            <span>Current monthly {money(calc.mixRent.current / 12)}</span>
            <span>Pro forma monthly {money(calc.mixRent.proforma / 12)}</span>
            <span>Current annual {money(calc.mixRent.current)}</span>
            <span>Pro forma annual {money(calc.mixRent.proforma)}</span>
          </div>
        </div>
      )}

      <p className="mt-2 text-[11px] text-oak-sagelight">
        Total SF = SF per unit × units. Rent is monthly per unit; annual rent (rent × units × 12) feeds Base
        rental income in the P&amp;L below. Comps are matched to each component by asset type and weighted by
        total square footage, so a mixed-use property blends its retail, office, and multifamily comps automatically.
        {multi && " Every address feeds the same P&L and valuation; % of SF is each row's share of all addresses combined."}
      </p>
    </Card>
  );
}

function NoteToggle({ note, open, onToggle }: { note?: string; open: boolean; onToggle: () => void }) {
  const has = Boolean(note?.trim());
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={open ? "Hide comp note" : has ? "Show comp note" : "Add comp note"}
      aria-expanded={open}
      title={has && !open ? note : open ? "Hide note" : "Add a note"}
      className={`relative rounded-md p-1 ${
        open
          ? "bg-oak-sage/15 text-oak-sage"
          : has
            ? "text-oak-sage hover:bg-foreground/[0.05]"
            : "text-oak-line hover:text-oak-sagelight"
      }`}
    >
      <svg width="16" height="16" viewBox="0 0 20 20" fill={has ? "currentColor" : "none"} fillOpacity={has ? 0.18 : 0}>
        <path
          d="M3 4.5A1.5 1.5 0 0 1 4.5 3h11A1.5 1.5 0 0 1 17 4.5v7a1.5 1.5 0 0 1-1.5 1.5H9.5L6 16.5V13H4.5A1.5 1.5 0 0 1 3 11.5v-7z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
      {has && !open && <span className="absolute right-0 top-0 h-1.5 w-1.5 rounded-full bg-oak-emerald" />}
    </button>
  );
}

// The comp tables carry more columns than the rest of the tab, so their type runs a size smaller.
const cth = "px-1.5 py-1 text-left text-[10px] font-semibold uppercase tracking-wide text-oak-sage";
const cthR = `${cth} text-right`;
const ctd = "px-1.5 py-1 text-[12px] text-oak-ink";
const ctdR = `${ctd} text-right tabular-nums`;

// The sale and rent tables share the widths of their first six columns (Use through Sale / Lease date) so those
// columns line up down the page; the columns after that are different in each table and size themselves.
const SHARED_COL_WIDTHS = [54, 190, 112, 150, 84, 132];
function SharedCols() {
  return (
    <>
      {SHARED_COL_WIDTHS.map((w, i) => (
        <col key={i} style={{ width: w }} />
      ))}
    </>
  );
}

// One of the two rent figures on a rent comp. The "source" one is typed into; the other is calculated and read-only.
// The dot beside it marks which is which, and clicking the dot on the calculated one makes it the source.
function RentBasisCell({
  label,
  active,
  value,
  onEdit,
  onMakeSource,
  sourceHint,
}: {
  label: string;
  active: boolean;
  value: number;
  onEdit: (n: number) => void;
  // Undefined when this one can't be made the typed figure yet (sourceHint says why).
  onMakeSource?: () => void;
  sourceHint?: string;
}) {
  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        role="radio"
        aria-checked={active}
        aria-label={`${label}: ${active ? "typed in" : "calculated; click to type this one instead"}`}
        title={active ? "You type this one; the other is calculated" : (sourceHint ?? "Calculated. Click to type this one instead")}
        disabled={!active && !onMakeSource}
        onClick={active ? undefined : onMakeSource}
        className={`h-3 w-3 shrink-0 rounded-full border disabled:cursor-not-allowed disabled:opacity-40 ${active ? "border-oak-sage bg-oak-sage" : "border-oak-line bg-card hover:border-oak-sage"}`}
      />
      {active ? (
        <NumField ariaLabel={label} prefix="$" decimals={2} value={value} onChange={onEdit} className="min-w-0 flex-1" />
      ) : (
        <div aria-label={label} className="min-w-0 flex-1 px-1.5 py-1 text-right text-[12px] tabular-nums text-oak-sagelight">
          {value > 0 ? `$${value.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}` : "$0"}
        </div>
      )}
    </div>
  );
}

// Rent comps against the subject's own rows, one line per sub-type in use. Only appears once a row or comp has a sub-type.
function SubtypeTable({ uw, scope, heading = "Rent by sub-type" }: { uw: Underwriting; scope?: PropertyScope; heading?: string }) {
  const stats = calcSubtypeStats(uw, scope);
  if (stats.length === 0) return null;
  return (
    <>
      <div className="mt-5 text-[12px] font-semibold text-oak-ink">{heading}</div>
      <div className="overflow-x-auto">
        <table className="mt-1 w-full min-w-[820px]">
          <thead>
            <tr>
              <th className={th}>Asset type</th>
              <th className={th}>Sub-type</th>
              <th className={thR}>Rent comps</th>
              <th className={thR}>Comp avg $/SF/yr</th>
              <th className={thR}>Comp avg $/MO</th>
              <th className={thR}>Subject units</th>
              <th className={thR}>In-place $/unit/mo</th>
              <th className={thR}>Pro forma $/unit/mo</th>
            </tr>
          </thead>
          <tbody>
            {stats.map((t) => (
              <tr key={`${t.type}|${t.subtype}`} className="border-t border-oak-line/60">
                <td className={td}>{t.type}</td>
                <td className={td}>{t.subtype}</td>
                <td className={tdR}>{t.compCount}</td>
                <td className={tdR}>{t.rentPsf != null ? money(t.rentPsf, 2) : "—"}</td>
                <td className={tdR}>{t.rentMo != null ? money(t.rentMo, 0) : "—"}</td>
                <td className={tdR}>{t.units > 0 ? t.units.toLocaleString() : "—"}</td>
                <td className={tdR}>{t.inPlace != null && t.inPlace > 0 ? money(t.inPlace, 0) : "—"}</td>
                <td className={tdR}>{t.proforma != null && t.proforma > 0 ? money(t.proforma, 0) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

// One comp row that can be dragged up or down within its own table. The table body of each comp holds the row and its
// open note, so they move together. The grip is the only part that starts a drag, so typing in the cells is unaffected.
function SortRow({ id, children }: { id: string; children: (grip: ReactNode) => ReactNode }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id });
  const grip = (
    <button
      type="button"
      ref={setActivatorNodeRef}
      aria-label="Drag to reorder this comp"
      title="Drag to reorder"
      {...attributes}
      {...listeners}
      className="flex h-5 w-3 shrink-0 cursor-grab touch-none items-center justify-center rounded text-oak-line hover:text-oak-sage active:cursor-grabbing"
    >
      <svg width="8" height="14" viewBox="0 0 8 14" fill="currentColor" aria-hidden>
        <circle cx="2" cy="2" r="1.2" />
        <circle cx="6" cy="2" r="1.2" />
        <circle cx="2" cy="7" r="1.2" />
        <circle cx="6" cy="7" r="1.2" />
        <circle cx="2" cy="12" r="1.2" />
        <circle cx="6" cy="12" r="1.2" />
      </svg>
    </button>
  );
  return (
    <tbody
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform ? { ...transform, x: 0, scaleX: 1, scaleY: 1 } : null),
        transition,
        position: "relative",
        zIndex: isDragging ? 5 : undefined,
        background: isDragging ? "#fff" : undefined,
        boxShadow: isDragging ? "0 4px 14px rgba(0,0,0,.18)" : undefined,
        opacity: isDragging ? 0.92 : undefined,
      }}
    >
      {children(grip)}
    </tbody>
  );
}

// Moves one comp within its own group (one property's table) without disturbing where the other comps sit in the saved list.
function moveWithin<T extends { id: string }>(list: T[], group: T[], activeId: string, overId: string): T[] {
  const ids = group.map((c) => c.id);
  const from = ids.indexOf(activeId);
  const to = ids.indexOf(overId);
  if (from < 0 || to < 0 || from === to) return list;
  const order = arrayMove(ids, from, to);
  const byId = new Map(list.map((c) => [c.id, c] as const));
  const next = [...list];
  list.forEach((c, slot) => {
    const k = ids.indexOf(c.id);
    if (k >= 0) next[slot] = byId.get(order[ids.indexOf(c.id)])!;
  });
  return next;
}

interface CompGroup {
  id: string | null; // null: comps that apply to every property (or the only table when the deal has one property)
  number: number; // 0 for "every property"
  title: string;
}

export function CompsCard({ uw, calc, update, lead, addresses }: CompsCardProps) {
  // Subject properties to link comps to. Nothing about this shows unless the deal has more than one.
  const choices: PropertyChoice[] = useMemo(() => buildPropertyChoices(lead, addresses), [lead.property_address, lead.city, lead.state, addresses]);
  const multiProperty = addresses.length > 0;
  const valid = useMemo(() => new Set(addresses.map((a) => a.id)), [addresses]);
  // A link to a property that has since been removed reads as "every property"; links are ignored with a single property.
  const linkOf = (c: { addressId?: string | null }) => (multiProperty && c.addressId && choices.some((x) => x.id === c.addressId) ? c.addressId : null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const moveSaleIn = (comps: SaleComp[]) => ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    update((u) => ({ ...u, saleComps: moveWithin(u.saleComps, comps, String(active.id), String(over.id)) }));
  };
  const moveRentIn = (comps: RentComp[]) => ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    update((u) => ({ ...u, rentComps: moveWithin(u.rentComps, comps, String(active.id), String(over.id)) }));
  };
  const defaultType = uw.mix[0]?.type ?? ASSET_CLASSES[0];
  const mixTypes = Array.from(new Set([...uw.mix.map((m) => m.type), ...ASSET_CLASSES]));
  // Notes stay folded away until asked for, so a long list of comps doesn't turn into a wall of text.
  const [openNotes, setOpenNotes] = useState<Set<string>>(new Set());
  const toggleNote = (id: string) =>
    setOpenNotes((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const addSale = (link?: string) =>
    update((u) => ({
      ...u,
      saleComps: [...u.saleComps, { id: uid(), address: "", type: defaultType, saleDate: "", price: 0, sf: 0, capRate: 0, include: true, ...(link ? { addressId: link } : {}) }],
    }));
  const addRent = (link?: string) =>
    update((u) => ({
      ...u,
      rentComps: [...u.rentComps, { id: uid(), address: "", type: defaultType, sf: 0, rentPsf: 0, leaseType: LEASE_TYPES[0], include: true, ...(link ? { addressId: link } : {}) }],
    }));

  // With several properties the comps are shown one table per property, plus any that apply to every property.
  const groups: CompGroup[] = multiProperty
    ? [{ id: null, number: 0, title: "Every property" }, ...choices.map((c) => ({ id: c.id, number: c.number, title: c.label }))]
    : [{ id: null, number: 0, title: "" }];

  const facts = useMemo(() => propertyFacts(lead, addresses, uw.mix), [lead.year_built, lead.year_renovated, addresses, uw.mix]);
  // Years and total SF beside a property's address. The "every property" group shows the combined SF of all of them.
  const factsOf = (g: CompGroup): PropertyFacts | undefined =>
    g.id === null ? (multiProperty ? { yearBuilt: null, yearRenovated: null, sf: calc.subjectSf } : facts[MAIN_PIN_ID]) : facts[g.id];

  const groupHeader = (g: CompGroup, count: number, kind: string, onAdd: () => void) => (
    <div className="mb-1.5 mt-3 flex items-center justify-between gap-2 rounded-md bg-foreground/[0.03] px-2.5 py-1.5">
      <div className="flex min-w-0 items-center gap-2 text-[12px] font-semibold text-oak-ink">
        {g.number ? (
          <span className="shrink-0 rounded-full bg-oak-dark px-2 py-0.5 text-[10px] text-oak-cream">Property {g.number}</span>
        ) : (
          <span className="shrink-0 rounded-full border border-oak-line px-2 py-0.5 text-[10px] text-oak-sage">All</span>
        )}
        <span className="truncate font-medium">{g.title}</span>
        <PropertyFactsLine facts={factsOf(g)} />
        <span className="shrink-0 font-normal text-oak-sagelight">
          {count} comp{count === 1 ? "" : "s"}
        </span>
      </div>
      <SmallButton onClick={onAdd}>+ Add {kind} comp</SmallButton>
    </div>
  );

  const renderSaleTable = (comps: SaleComp[], key: string) => (
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={moveSaleIn(comps)}>
      <div className="overflow-x-auto [&_input]:text-[12px] [&_select]:text-[12px]">
        <table className="w-full min-w-[1280px] table-fixed">
          <colgroup>
            <SharedCols />
            <col style={{ width: 84 }} />
            <col />
            <col />
            <col />
            <col style={{ width: 84 }} />
            <col />
            <col />
            <col style={{ width: 64 }} />
          </colgroup>
          <thead>
            <tr>
              <th className={cth}>Use</th>
              <th className={cth}>Address / property</th>
              <th className={cth}>Type</th>
              <th className={cth}>Status</th>
              <th className={cthR}>Days on Mkt</th>
              <th className={cth}>Sale date</th>
              <th className={cthR}>Year built</th>
              <th className={cthR}>Sale price</th>
              <th className={cthR}>SF</th>
              <th className={cthR}>$/SF</th>
              <th className={cthR} title="Multifamily comps only">Units</th>
              <th className={cthR} title="Sale price / units. Multifamily comps only">$/Unit</th>
              <th className={cthR}>Cap rate</th>
              <th />
            </tr>
          </thead>
          {comps.length === 0 && (
            <tbody>
              <tr>
                <td colSpan={14} className="px-2 py-3 text-[12px] text-oak-sagelight">
                  No sale comps yet.
                </td>
              </tr>
            </tbody>
          )}
            <SortableContext items={comps.map((c) => c.id)} strategy={verticalListSortingStrategy}>
            {comps.map((c) => {
              const set = (patch: Partial<typeof c>) =>
                update((u) => ({ ...u, saleComps: u.saleComps.map((x) => (x.id === c.id ? { ...x, ...patch } : x)) }));
              return (
                <SortRow key={c.id} id={c.id}>{(grip) => (
                <>
                <tr className={`border-t border-oak-line/60 ${c.include ? "" : "opacity-50"}`}>
                  <td className={ctd}>
                    <div className="flex items-center gap-1">
                      {grip}
                      <input
                        type="checkbox"
                        aria-label="Include comp"
                        checked={c.include}
                        onChange={(e) => set({ include: e.target.checked })}
                      />
                    </div>
                  </td>
                  <td className={ctd}>
                    <div className="group relative">
                      <TextField ariaLabel="Address" className={multiProperty ? "pr-6" : ""} value={c.address} onChange={(address) => set({ address })} />
                      {multiProperty && <PropertyLink value={linkOf(c)} choices={choices} onChange={(addressId) => set({ addressId })} />}
                    </div>
                  </td>
                  <td className={ctd}>
                    <SelectField ariaLabel="Type" value={c.type} options={mixTypes} onChange={(type) => set({ type })} />
                  </td>
                  <td className={ctd}>
                    <StatusPill ariaLabel="Sale status" value={c.status} options={["For Sale", "Sold"] as const} onChange={(status) => set({ status })} />
                  </td>
                  <td className={ctd}>
                    <NumField ariaLabel="Days on market" value={c.daysOnMarket ?? 0} onChange={(daysOnMarket) => set({ daysOnMarket })} className="min-w-[56px]" />
                  </td>
                  <td className={ctd}>
                    <TextField ariaLabel="Sale date" type="date" value={c.saleDate} onChange={(saleDate) => set({ saleDate })} />
                  </td>
                  <td className={ctd}>
                    <TextField
                      ariaLabel="Year built"
                      className="text-right tabular-nums"
                      placeholder="YYYY"
                      value={c.yearBuilt ? String(c.yearBuilt) : ""}
                      onChange={(v) => {
                        const digits = v.replace(/\D/g, "").slice(0, 4);
                        set({ yearBuilt: digits ? Number(digits) : undefined });
                      }}
                    />
                  </td>
                  <td className={ctd}>
                    <NumField ariaLabel="Sale price" prefix="$" value={c.price} onChange={(price) => set({ price })} />
                  </td>
                  <td className={ctd}>
                    <NumField ariaLabel="Comp SF" value={c.sf} onChange={(sf) => set({ sf })} />
                  </td>
                  <td className={ctdR}>{c.sf > 0 && c.price > 0 ? money(c.price / c.sf, 0) : "—"}</td>
                  {c.type === "Multifamily" ? (
                    <>
                      <td className={ctd}>
                        <NumField ariaLabel="Comp units" value={c.units ?? 0} onChange={(units) => set({ units })} />
                      </td>
                      <td className={ctdR}>{salePricePerUnit(c) != null ? money(salePricePerUnit(c) as number, 0) : "—"}</td>
                    </>
                  ) : (
                    <>
                      <td className={`${ctdR} text-oak-sagelight`} title="Units apply to Multifamily comps">
                        —
                      </td>
                      <td className={`${ctdR} text-oak-sagelight`}>—</td>
                    </>
                  )}
                  <td className={ctd}>
                    <NumField ariaLabel="Cap rate" suffix="%" decimals={2} value={c.capRate} onChange={(capRate) => set({ capRate })} />
                  </td>
                  <td className="w-16 whitespace-nowrap text-right">
                    <NoteToggle note={c.note} open={openNotes.has(c.id)} onToggle={() => toggleNote(c.id)} />
                    <SmallButton danger title="Remove" onClick={() => update((u) => ({ ...u, saleComps: u.saleComps.filter((x) => x.id !== c.id) }))}>
                      ×
                    </SmallButton>
                  </td>
                </tr>
                {openNotes.has(c.id) && (
                  <tr className="bg-foreground/[0.02]">
                    <td />
                    <td colSpan={13} className="px-2 pb-2">
                      <textarea
                        rows={2}
                        autoFocus
                        aria-label="Comp note"
                        placeholder="Why this comp? Condition, location, adjustments..."
                        value={c.note ?? ""}
                        onChange={(e) => set({ note: e.target.value })}
                        className="w-full rounded-md border border-oak-line bg-card px-2 py-1.5 text-[13px] text-oak-ink focus:border-oak-sage focus:outline-none"
                      />
                    </td>
                  </tr>
                )}
                </>
                )}</SortRow>
              );
            })}
            </SortableContext>
        </table>
      </div>
      </DndContext>
  );

  const renderRentTable = (comps: RentComp[], key: string) => (
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={moveRentIn(comps)}>
      <div className="overflow-x-auto [&_input]:text-[12px] [&_select]:text-[12px]">
        <table className="w-full min-w-[1340px] table-fixed">
          <colgroup>
            <SharedCols />
            <col style={{ width: 150 }} />
            <col />
            <col />
            <col />
            <col />
            <col style={{ width: 64 }} />
          </colgroup>
          <thead>
            <tr>
              <th className={cth}>Use</th>
              <th className={cth}>Address / property</th>
              <th className={cth}>Type</th>
              <th className={cth}>Status</th>
              <th className={cthR}>Days on Mkt</th>
              <th className={cth}>Lease date</th>
              <th className={cth} title="Space type within the asset type. For Multifamily this is the unit mix">Sub-type</th>
              <th className={cthR}>SF</th>
              <th className={cthR} title="Click the dot beside a rent to choose which one you type; the other is calculated from it">Rent $/SF/yr</th>
              <th className={cthR} title="Total rent per month. Click the dot beside a rent to choose which one you type; the other is calculated from it using the comp's SF">Rent $/MO</th>
              <th className={cth}>Lease type</th>
              <th />
            </tr>
          </thead>
          {comps.length === 0 && (
            <tbody>
              <tr>
                <td colSpan={12} className="px-2 py-3 text-[12px] text-oak-sagelight">
                  No rent comps yet.
                </td>
              </tr>
            </tbody>
          )}
            <SortableContext items={comps.map((c) => c.id)} strategy={verticalListSortingStrategy}>
            {comps.map((c) => {
              const set = (patch: Partial<typeof c>) =>
                update((u) => ({ ...u, rentComps: u.rentComps.map((x) => (x.id === c.id ? patchRentComp(x, patch) : x)) }));
              const fromMo = c.rentBasis === "mo";
              const switchTo = (basis: "yr" | "mo") =>
                update((u) => ({ ...u, rentComps: u.rentComps.map((x) => (x.id === c.id ? switchRentBasis(x, basis) : x)) }));
              return (
                <SortRow key={c.id} id={c.id}>{(grip) => (
                <>
                <tr className={`border-t border-oak-line/60 ${c.include ? "" : "opacity-50"}`}>
                  <td className={ctd}>
                    <div className="flex items-center gap-1">
                      {grip}
                      <input
                        type="checkbox"
                        aria-label="Include comp"
                        checked={c.include}
                        onChange={(e) => set({ include: e.target.checked })}
                      />
                    </div>
                  </td>
                  <td className={ctd}>
                    <div className="group relative">
                      <TextField ariaLabel="Address" className={multiProperty ? "pr-6" : ""} value={c.address} onChange={(address) => set({ address })} />
                      {multiProperty && <PropertyLink value={linkOf(c)} choices={choices} onChange={(addressId) => set({ addressId })} />}
                    </div>
                  </td>
                  <td className={ctd}>
                    <SelectField ariaLabel="Type" value={c.type} options={mixTypes} onChange={(type) => set({ type, subtype: keepSubtype(type, c.subtype) })} />
                  </td>
                  <td className={ctd}>
                    <StatusPill ariaLabel="Lease status" value={c.status} options={["For Lease", "Leased"] as const} onChange={(status) => set({ status })} />
                  </td>
                  <td className={ctd}>
                    <NumField ariaLabel="Days on market" value={c.daysOnMarket ?? 0} onChange={(daysOnMarket) => set({ daysOnMarket })} className="min-w-[56px]" />
                  </td>
                  <td className={ctd}>
                    <TextField ariaLabel="Lease date" type="date" value={c.leaseDate ?? ""} onChange={(leaseDate) => set({ leaseDate })} />
                  </td>
                  <td className={ctd}>
                    <SubtypeSelect ariaLabel="Rent comp sub-type" type={c.type} value={c.subtype} onChange={(subtype) => set({ subtype })} />
                  </td>
                  <td className={ctd}>
                    <NumField ariaLabel="Comp SF" value={c.sf} onChange={(sf) => set({ sf })} />
                  </td>
                  <td className={ctd}>
                    <RentBasisCell
                      label="Rent per SF per year"
                      active={fromMo ? false : true}
                      value={c.rentPsf}
                      onEdit={(rentPsf) => set({ rentBasis: "yr", rentPsf })}
                      onMakeSource={() => switchTo("yr")}
                    />
                  </td>
                  <td className={ctd}>
                    <RentBasisCell
                      label="Rent per month"
                      active={fromMo}
                      value={rentMonthly(c)}
                      onEdit={(rentMo) => set({ rentBasis: "mo", rentMo })}
                      // Needs the comp's SF to turn a monthly rent back into $/SF/yr, so it can't be the typed one before that.
                      onMakeSource={c.sf > 0 ? () => switchTo("mo") : undefined}
                      sourceHint={c.sf > 0 ? undefined : "Enter the comp's SF first"}
                    />
                  </td>
                  <td className={ctd}>
                    <SelectField ariaLabel="Lease type" value={c.leaseType} options={LEASE_TYPES} onChange={(leaseType) => set({ leaseType })} />
                  </td>
                  <td className="w-16 whitespace-nowrap text-right">
                    <NoteToggle note={c.note} open={openNotes.has(c.id)} onToggle={() => toggleNote(c.id)} />
                    <SmallButton danger title="Remove" onClick={() => update((u) => ({ ...u, rentComps: u.rentComps.filter((x) => x.id !== c.id) }))}>
                      ×
                    </SmallButton>
                  </td>
                </tr>
                {openNotes.has(c.id) && (
                  <tr className="bg-foreground/[0.02]">
                    <td />
                    <td colSpan={11} className="px-2 pb-2">
                      <textarea
                        rows={2}
                        autoFocus
                        aria-label="Comp note"
                        placeholder="Why this comp? Condition, location, adjustments..."
                        value={c.note ?? ""}
                        onChange={(e) => set({ note: e.target.value })}
                        className="w-full rounded-md border border-oak-line bg-card px-2 py-1.5 text-[13px] text-oak-ink focus:border-oak-sage focus:outline-none"
                      />
                    </td>
                  </tr>
                )}
                </>
                )}</SortRow>
              );
            })}
            </SortableContext>
        </table>
      </div>
      </DndContext>
  );

  // Comp averages by asset component, for one property or for the whole deal.
  const sumStats = (stats: TypeStats[]) => {
    const sf = stats.reduce((a, t) => a + t.sf, 0);
    const capRows = stats.filter((t) => t.saleCap != null && t.sf > 0);
    const capSf = capRows.reduce((a, t) => a + t.sf, 0);
    return {
      sf,
      value: stats.reduce((a, t) => a + (t.salePsf ?? 0) * t.sf, 0),
      rent: stats.reduce((a, t) => a + (t.rentPsf ?? 0) * t.sf, 0),
      cap: capSf > 0 ? capRows.reduce((a, t) => a + (t.saleCap as number) * t.sf, 0) / capSf : null,
    };
  };
  const renderMetrics = (stats: TypeStats[], tot: { sf: number; value: number; rent: number; cap: number | null }, blendedLabel = "Blended") => (
    <table className="mt-1 w-full">
      <thead>
        <tr>
          <th className={th}>Component</th>
          <th className={thR}>SF</th>
          <th className={thR}>Avg sale $/SF</th>
          <th className={thR}>Avg cap</th>
          <th className={thR}>Avg rent $/SF</th>
          <th className={thR}>Implied value</th>
          <th className={thR}>Implied rent</th>
        </tr>
      </thead>
      <tbody>
        {stats.map((t) => (
          <tr key={t.type} className="border-t border-oak-line/60">
            <td className={td}>
              {t.type}
              {(t.saleFallback || t.rentFallback) && (
                <span className="ml-1.5 text-[11px] text-amber-700" title="No comps of this type; using all included comps">
                  (all comps)
                </span>
              )}
            </td>
            <td className={tdR}>{t.sf.toLocaleString()}</td>
            <td className={tdR}>{t.salePsf != null ? money(t.salePsf, 0) : "—"}</td>
            <td className={tdR}>{t.saleCap != null ? `${t.saleCap.toFixed(2)}%` : "—"}</td>
            <td className={tdR}>{t.rentPsf != null ? money(t.rentPsf, 2) : "—"}</td>
            <td className={tdR}>{t.salePsf != null ? money(t.salePsf * t.sf) : "—"}</td>
            <td className={tdR}>{t.rentPsf != null ? money(t.rentPsf * t.sf) : "—"}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr className="border-t border-oak-line font-semibold">
          <td className={td}>{blendedLabel}</td>
          <td className={tdR}>{tot.sf.toLocaleString()}</td>
          <td className={tdR}>{tot.sf > 0 && tot.value > 0 ? money(tot.value / tot.sf, 0) : "—"}</td>
          <td className={tdR}>{tot.cap != null ? `${tot.cap.toFixed(2)}%` : "—"}</td>
          <td className={tdR}>{tot.sf > 0 && tot.rent > 0 ? money(tot.rent / tot.sf, 2) : "—"}</td>
          <td className={tdR}>{money(tot.value)}</td>
          <td className={tdR}>{money(tot.rent)}</td>
        </tr>
      </tfoot>
    </table>
  );
  const allTotals = { sf: calc.subjectSf, value: calc.salesCompValue, rent: calc.marketRent, cap: calc.compWeightedCap };

  return (
    <Card title="Comparables">
      {!multiProperty && (mainAddressLine(lead) || facts[MAIN_PIN_ID].yearBuilt || facts[MAIN_PIN_ID].yearRenovated) && (
        <div className="mb-3 flex flex-wrap items-center gap-2 text-[13px] font-medium text-oak-ink">
          <span className="min-w-0 truncate">{mainAddressLine(lead)}</span>
          <PropertyFactsLine facts={facts[MAIN_PIN_ID]} />
        </div>
      )}
      {multiProperty && <p className="mb-1 text-[12px] text-oak-sagelight">This deal has several properties, so each one has its own comps and averages. A comp marked for every property counts toward all of them.</p>}
      <div className="mb-2 flex items-center justify-between">
        <div className="text-[12px] font-semibold text-oak-ink">Sale comparables</div>
        {!multiProperty && <SmallButton onClick={() => addSale()}>+ Add sale comp</SmallButton>}
      </div>
      {groups.map((g) => {
        const comps = uw.saleComps.filter((c) => linkOf(c) === g.id);
        if (multiProperty && g.id === null && comps.length === 0) return null;
        return (
          <div key={g.id ?? "all"}>
            {multiProperty && groupHeader(g, comps.length, "sale", () => addSale(g.id ?? undefined))}
            {!multiProperty || comps.length > 0 ? renderSaleTable(comps, g.id ?? "all") : <div className="px-2 pb-1 text-[12px] text-oak-sagelight">No sale comps for this property yet.</div>}
          </div>
        );
      })}

      <div className="mb-2 mt-5 flex items-center justify-between">
        <div className="text-[12px] font-semibold text-oak-ink">Rent comparables</div>
        {!multiProperty && <SmallButton onClick={() => addRent()}>+ Add rent comp</SmallButton>}
      </div>
      {groups.map((g) => {
        const comps = uw.rentComps.filter((c) => linkOf(c) === g.id);
        if (multiProperty && g.id === null && comps.length === 0) return null;
        return (
          <div key={g.id ?? "all"}>
            {multiProperty && groupHeader(g, comps.length, "rent", () => addRent(g.id ?? undefined))}
            {!multiProperty || comps.length > 0 ? renderRentTable(comps, g.id ?? "all") : <div className="px-2 pb-1 text-[12px] text-oak-sagelight">No rent comps for this property yet.</div>}
          </div>
        );
      })}

      {multiProperty ? (
        <>
          {calc.propertyStats.map(({ property, stats }) => {
            const c = choices.find((x) => x.id === property);
            if (!c) return null;
            return (
              <div key={property}>
                <div className="mt-5 flex items-center gap-2 text-[12px] font-semibold text-oak-ink">
                  <span className="rounded-full bg-oak-dark px-2 py-0.5 text-[10px] text-oak-cream">Property {c.number}</span>
                  Comp-implied metrics (by asset component)
                  <span className="truncate font-normal text-oak-sagelight">{c.label}</span>
                </div>
                {stats.length === 0 ? <div className="px-2 py-2 text-[12px] text-oak-sagelight">No asset components at this property yet.</div> : renderMetrics(stats, sumStats(stats), "This property")}
              </div>
            );
          })}
          <div className="mt-5 text-[12px] font-semibold text-oak-ink">All properties together</div>
          <table className="mt-1 w-full">
            <tbody>
              <tr className="border-t border-oak-line font-semibold">
                <td className={td}>Blended</td>
                <td className={tdR}>{allTotals.sf.toLocaleString()}</td>
                <td className={tdR}>{allTotals.sf > 0 && allTotals.value > 0 ? money(allTotals.value / allTotals.sf, 0) : "—"}</td>
                <td className={tdR}>{allTotals.cap != null ? `${allTotals.cap.toFixed(2)}%` : "—"}</td>
                <td className={tdR}>{allTotals.sf > 0 && allTotals.rent > 0 ? money(allTotals.rent / allTotals.sf, 2) : "—"}</td>
                <td className={tdR}>{money(allTotals.value)}</td>
                <td className={tdR}>{money(allTotals.rent)}</td>
              </tr>
            </tbody>
          </table>
        </>
      ) : (
        <>
          <div className="mt-5 text-[12px] font-semibold text-oak-ink">Comp-implied metrics (by asset component)</div>
          {renderMetrics(calc.typeStats, allTotals)}
        </>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <SmallButton
          title="Set both cap rates to the SF-weighted average of included sale comps"
          onClick={() => {
            if (calc.compWeightedCap == null) return;
            const cap = Math.round(calc.compWeightedCap * 100) / 100;
            update((u) => ({ ...u, capRateCurrent: cap, capRateProforma: cap }));
          }}
        >
          Set cap rates from comps
        </SmallButton>
        <SmallButton
          title="Set each asset component's pro forma rent per unit from the average rent $/SF of its included rent comps"
          onClick={() => {
            // A row with a sub-type uses the average of rent comps of that same sub-type when there are any, otherwise its asset type.
            // With several properties a row reads only its own property's comps (and those that apply to every property).
            update((u) => ({
              ...u,
              mix: u.mix.map((m) => {
                const psf = rentPsfFor(u, m.type, m.subtype, multiProperty ? { property: rowProperty(m, valid), valid } : undefined);
                return psf && m.sf > 0 ? { ...m, proformaRent: Math.round((psf * m.sf) / 12) } : m;
              }),
            }));
          }}
        >
          Set pro forma rents from comps
        </SmallButton>
      </div>

      {multiProperty ? (
        choices.map((c) => <SubtypeTable key={c.id} uw={uw} scope={{ property: c.id, valid }} heading={`Rent by sub-type, property ${c.number}`} />)
      ) : (
        <SubtypeTable uw={uw} />
      )}

      <CompsMap uw={uw} lead={lead} addresses={addresses} update={update} />
    </Card>
  );
}
