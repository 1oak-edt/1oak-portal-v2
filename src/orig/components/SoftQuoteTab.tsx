import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api } from "../api";
import markUrl from "../assets/1oak-mark-light.png";
import type { Lead } from "../types";
import {
  FIELDS,
  ITEM_GROUPS,
  STRUCTURES,
  TERMS,
  blankFields,
  computedText,
  defaultSoftQuote,
  defaultTermIds,
  derivedNumber,
  fieldRaw,
  formatField,
  itemApplies,
  newItem,
  normalizeSoftQuote,
  quoteTagline,
  structureById,
  suggestedItemLabels,
  type ComputedKey,
  type FieldDef,
  type FieldKey,
  type Part,
  type SoftQuoteData,
  type TermDef,
} from "../utils/softQuote";
import { parseNum } from "../utils/termSheet";

type SaveStatus = "saved" | "saving" | "unsaved" | "error";

const SAVE_DELAY_MS = 900;

interface QuoteContext {
  data: SoftQuoteData;
  setValue: (key: FieldKey, value: string) => void;
}

const QCtx = createContext<QuoteContext | null>(null);

function useQuote(): QuoteContext {
  const ctx = useContext(QCtx);
  if (!ctx) throw new Error("Soft quote field used outside the soft quote");
  return ctx;
}

const fieldBase =
  "inline-block max-w-full border-0 border-b border-dashed px-1 py-0 align-baseline font-[inherit] text-[inherit] leading-[inherit] text-oak-ink focus:border-oak-dark focus:outline-none";
const emptyTone = "border-amber-600 bg-amber-200/80 placeholder:text-amber-900/50";
const optionalTone = "border-oak-line bg-foreground/[0.03] placeholder:text-oak-sagelight";
const filledTone = "border-oak-gold bg-oak-goldlight/50";

// Inline fill-in field. Calculated fields (LTV, LTC, initial advance...) show their figure until someone types over it.
function F({ k, wide }: { k: FieldKey; wide?: boolean }) {
  const { data, setValue } = useQuote();
  const def: FieldDef = FIELDS[k];
  const typed = data.values[k] ?? "";
  const raw = fieldRaw(data, k);
  const empty = !raw.trim();
  const [focused, setFocused] = useState(false);
  const tone = empty ? (def.optional ? optionalTone : emptyTone) : filledTone;
  const common = { "data-empty": empty && !def.optional ? "true" : undefined, "aria-label": def.label, title: def.label } as const;
  const sizing = wide ? { width: "100%" } : undefined;

  if (def.kind === "select") {
    return (
      <select {...common} value={typed} onChange={(e) => setValue(k, e.target.value)} className={`${fieldBase} ${tone}`}>
        {(def.options ?? []).map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    );
  }

  if (def.kind === "date") {
    return (
      <input {...common} type="date" value={typed} onChange={(e) => setValue(k, e.target.value)} className={`${fieldBase} ${tone}`} />
    );
  }

  const derived = derivedNumber(data, k);
  const typedNum = parseNum(typed);
  const overridden = derived !== null && typed.trim() !== "" && (typedNum === null || Math.abs(typedNum - derived) > 0.005);
  // While typing, show exactly what was typed (the trimmed value would swallow a space before the next word).
  const shown = focused ? (typed !== "" ? typed : raw) : empty ? "" : formatField(k, raw);
  const numeric = def.kind === "money" || def.kind === "pct" || def.kind === "int" || def.kind === "num";
  const width = def.kind === "text" ? Math.max(shown.length || def.placeholder.length, 14) : Math.max(shown.length || def.placeholder.length, 3);

  return (
    <>
      <input
        {...common}
        inputMode={numeric ? "decimal" : undefined}
        value={shown}
        placeholder={def.placeholder}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={(e) => setValue(k, e.target.value)}
        style={sizing ?? { width: `${width + 1}ch` }}
        className={`${fieldBase} ${tone}`}
      />
      {derived !== null && !overridden && !wide && (
        <span className="ml-1 align-baseline font-sans text-[10px] font-semibold uppercase tracking-wide text-oak-sagelight" title="Calculated from the other fields — type to override">
          auto
        </span>
      )}
      {overridden && (
        <button
          type="button"
          onClick={() => setValue(k, "")}
          className="ml-1 align-baseline font-sans text-[11px] font-semibold text-oak-sage hover:text-oak-ink"
          title="Go back to the calculated figure"
        >
          ↺ auto
        </button>
      )}
    </>
  );
}

function Computed({ c }: { c: ComputedKey }) {
  const { data } = useQuote();
  return <>{computedText(c, data)}</>;
}

function renderParts(parts: Part[]): ReactNode {
  return parts.map((part, i) => {
    if (typeof part === "string") return <span key={i}>{part}</span>;
    if ("f" in part) return <F key={i} k={part.f} />;
    if (part.c === "termTo") {
      return (
        <span key={i}>
          {" to "}
          <F k="termMax" />
        </span>
      );
    }
    if (part.c === "purchaseClause") {
      return (
        <span key={i}>
          {" toward a "}
          <F k="purchasePrice" />
          {" purchase price"}
        </span>
      );
    }
    return <Computed key={i} c={part.c} />;
  });
}

function MetaRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 items-center gap-x-4 gap-y-0.5 sm:grid-cols-[110px_minmax(0,1fr)]">
      <div className="font-mono text-[11px] uppercase tracking-wider text-oak-sage">{label}</div>
      <div>{children}</div>
    </div>
  );
}

const pillBase = "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12.5px] font-medium leading-tight";

export function SoftQuoteTab({ lead, currentUser }: { lead: Lead; currentUser: string }) {
  const [data, setData] = useState<SoftQuoteData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [status, setStatus] = useState<SaveStatus>("saved");
  const [meta, setMeta] = useState<{ updated_at: string | null; updated_by: string | null } | null>(null);
  const [pdfState, setPdfState] = useState<"idle" | "confirm" | "working" | "error">("idle");
  const [addLineOpen, setAddLineOpen] = useState(false);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [showAllItems, setShowAllItems] = useState(false);
  const [customItem, setCustomItem] = useState("");
  const [structureNote, setStructureNote] = useState<string | null>(null);

  const latest = useRef<SoftQuoteData | null>(null);
  const pending = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const paperRef = useRef<HTMLDivElement>(null);

  const load = useCallback(() => {
    setLoadError(null);
    Promise.all([api.getSoftQuote(lead.id), api.getUnderwriting(lead.id).catch(() => ({ data: null }))])
      .then(([saved, uwRes]) => {
        const defaults = defaultSoftQuote(lead, uwRes.data ?? null, currentUser);
        const model = saved.data ? normalizeSoftQuote(saved.data, defaults) : defaults;
        latest.current = model;
        setData(model);
        setMeta({ updated_at: saved.updated_at, updated_by: saved.updated_by });
      })
      .catch((e) => setLoadError(e instanceof Error ? e.message : "Failed to load the soft quote."));
    // Reload only when switching deals; later edits to the deal must not overwrite work in progress here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lead.id]);

  useEffect(() => {
    load();
  }, [load]);

  const flush = useCallback(async () => {
    if (!pending.current || !latest.current) return;
    pending.current = false;
    setStatus("saving");
    try {
      const res = await api.saveSoftQuote(lead.id, latest.current);
      setMeta(res);
      setStatus(pending.current ? "unsaved" : "saved");
    } catch {
      pending.current = true;
      setStatus("error");
    }
  }, [lead.id]);

  const update = useCallback(
    (fn: (d: SoftQuoteData) => SoftQuoteData) => {
      if (!latest.current) return;
      const next = fn(latest.current);
      latest.current = next;
      setData(next);
      pending.current = true;
      setStatus("unsaved");
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(flush, SAVE_DELAY_MS);
    },
    [flush]
  );

  useEffect(() => {
    return () => {
      window.clearTimeout(timer.current);
      if (pending.current) void flush();
    };
  }, [flush]);

  const ctx = useMemo<QuoteContext | null>(
    () => data && { data, setValue: (key, value) => update((d) => ({ ...d, values: { ...d.values, [key]: value } })) },
    [data, update]
  );

  if (loadError) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-700">
        {loadError}{" "}
        <button className="font-semibold underline" onClick={load}>
          Retry
        </button>
      </div>
    );
  }
  if (!data || !ctx) return <div className="py-16 text-center text-oak-sagelight">Loading soft quote...</div>;

  const structure = structureById(data.structure);
  const blanks = blankFields(data).length;
  const available = TERMS.filter((t) => !data.enabled.includes(t.id));
  const outstanding = data.items.filter((it) => !it.received).length;
  const haveLabels = new Set(data.items.map((it) => it.label));
  const missingSuggested = suggestedItemLabels(structure).filter((l) => !haveLabels.has(l));

  const statusText: Record<SaveStatus, string> = {
    saved: meta?.updated_at
      ? `Saved${meta.updated_by ? ` by ${meta.updated_by}` : ""} · ${new Date(meta.updated_at).toLocaleString()}`
      : "Not saved yet — changes save automatically",
    saving: "Saving…",
    unsaved: "Unsaved changes…",
    error: "Save failed — will retry on next change",
  };

  function changeStructure(id: string) {
    const next = structureById(id);
    update((d) => {
      // An item list nobody has touched follows the structure; one that has been edited or ticked off stays as it is.
      const starter = suggestedItemLabels(structureById(d.structure));
      const untouched =
        d.items.length === starter.length && d.items.every((it, i) => it.label === starter[i] && !it.received);
      return {
        ...d,
        structure: id,
        enabled: defaultTermIds(next),
        items: untouched ? suggestedItemLabels(next).map(newItem) : d.items,
      };
    });
    setStructureNote(`Line items updated for ${next.label}. Add or remove any line below — what you've typed is kept.`);
  }

  function addTerm(term: TermDef) {
    update((d) => ({ ...d, enabled: TERMS.map((t) => t.id).filter((id) => id === term.id || d.enabled.includes(id)) }));
  }

  function removeTerm(id: string) {
    update((d) => ({ ...d, enabled: d.enabled.filter((x) => x !== id) }));
  }

  const addItems = (labels: string[]) =>
    update((d) => {
      const have = new Set(d.items.map((it) => it.label.toLowerCase()));
      const fresh = labels.filter((l) => l.trim() && !have.has(l.trim().toLowerCase())).map((l) => newItem(l.trim()));
      return fresh.length ? { ...d, items: [...d.items, ...fresh] } : d;
    });

  function addCustomItem() {
    const label = customItem.trim();
    if (!label) return;
    addItems([label]);
    setCustomItem("");
  }

  async function runDownload() {
    if (!latest.current) return;
    setPdfState("working");
    try {
      const { downloadSoftQuotePdf } = await import("../utils/softQuotePdf");
      await downloadSoftQuotePdf(latest.current);
      setPdfState("idle");
    } catch {
      setPdfState("error");
    }
  }

  function jumpToBlank() {
    const el = paperRef.current?.querySelector<HTMLElement>('[data-empty="true"]');
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
    el?.focus({ preventScroll: true });
  }

  return (
    <QCtx.Provider value={ctx}>
      <div className="mx-auto max-w-[900px]">
        <div className="sticky -top-5 z-10 -mx-1 -mt-5 bg-oak-cream px-1 pb-2 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-oak-line bg-card px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <div>
                <div className="text-[12px] font-medium uppercase tracking-wide text-oak-sage">Soft Quote</div>
                <div className="text-[13px] text-oak-ink">
                  {blanks === 0 ? (
                    <span className="font-semibold text-oak-sage">All fields filled in</span>
                  ) : (
                    <>
                      <span className="font-semibold">{blanks}</span> field{blanks === 1 ? "" : "s"} still blank
                    </>
                  )}
                </div>
              </div>
              <label className="flex items-center gap-2 text-[12px] font-medium text-oak-sage">
                Loan structure
                <select
                  value={data.structure}
                  onChange={(e) => changeStructure(e.target.value)}
                  className="rounded-md border border-oak-line bg-card px-2 py-1.5 text-[13px] font-semibold text-oak-ink focus:border-oak-sage focus:outline-none"
                >
                  {STRUCTURES.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="flex items-center gap-3">
              <span className={`text-[11px] ${status === "error" ? "font-semibold text-red-700" : "text-oak-sagelight"}`}>
                {statusText[status]}
              </span>
              {blanks > 0 && (
                <button
                  onClick={jumpToBlank}
                  className="rounded-md border border-oak-line px-2.5 py-1 text-[12px] font-semibold text-oak-sage hover:border-oak-sage hover:text-oak-ink"
                >
                  Go to next blank
                </button>
              )}
              <button
                onClick={() => (blanks > 0 ? setPdfState("confirm") : runDownload())}
                disabled={pdfState === "working"}
                className="rounded-md border border-oak-dark bg-oak-dark px-3 py-1 text-[12px] font-semibold text-oak-cream hover:brightness-110 disabled:cursor-wait disabled:opacity-60"
              >
                {pdfState === "working" ? "Creating PDF…" : "Download PDF"}
              </button>
            </div>
          </div>
          {structureNote && (
            <div className="mt-2 flex items-center justify-between gap-3 rounded-md border border-oak-line bg-card px-3 py-2 text-[12.5px] text-oak-sage">
              <span>{structureNote}</span>
              <button onClick={() => setStructureNote(null)} className="text-[12px] font-medium underline">
                Dismiss
              </button>
            </div>
          )}
          {pdfState === "confirm" && (
            <div className="mt-2 flex flex-wrap items-center gap-3 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-[13px] text-amber-900">
              <span>
                {blanks} field{blanks === 1 ? " is" : "s are"} still blank and will show as [bracketed placeholders] in the PDF.
              </span>
              <button onClick={runDownload} className="rounded-md border border-amber-400 bg-card px-2.5 py-1 text-[12px] font-semibold hover:bg-amber-100">
                Download anyway
              </button>
              <button onClick={() => setPdfState("idle")} className="text-[12px] font-medium underline">
                Keep editing
              </button>
            </div>
          )}
          {pdfState === "error" && (
            <div className="mt-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700">
              Couldn't create the PDF. Try again.
            </div>
          )}
        </div>

        <div ref={paperRef} className="mt-3 overflow-hidden rounded-lg border border-oak-line bg-[#fafaf8] text-[14.5px] leading-[1.5] text-oak-ink shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-4 bg-[#191f10] px-6 py-5 sm:px-10">
            <div className="flex items-center gap-4">
              <img src={markUrl} alt="1Oak" className="h-12 w-auto" />
              <div>
                <div className="font-serif text-[26px] font-bold leading-none text-[#fafaf8]">1Oak Capital, LLC</div>
                <div className="mt-1.5 font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#e4c386]">Capital Solutions Redefined</div>
              </div>
            </div>
            <div className="text-right">
              <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#e4c386]">Soft Quote</div>
              <div className="mt-1 text-[12.5px] text-[#cdcdc3]">Summary of Quoted Terms</div>
              <div className="text-[12.5px] text-[#cdcdc3]">{quoteTagline(structure)}</div>
            </div>
          </div>
          <div className="h-[3px] bg-[#e4c386]" />

          <div className="px-6 pb-8 pt-7 sm:px-10">
            <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-oak-sage">Indicative terms · Non-binding</div>
            <h2 className="mb-5 mt-1 font-serif text-[40px] font-normal leading-none text-oak-ink">Quoted Terms</h2>

            <div className="mb-6 flex flex-col gap-3">
              <MetaRow label="Property">
                <F k="property" wide />
              </MetaRow>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <MetaRow label="Quote date">
                  <F k="quoteDate" />
                </MetaRow>
                <MetaRow label="Quote no.">
                  <F k="quoteNo" />
                </MetaRow>
              </div>
              <MetaRow label="From">
                <F k="from" wide />
              </MetaRow>
              <MetaRow label="Provided to">
                <F k="providedTo" wide />
              </MetaRow>
            </div>

            <p className="mb-5 max-w-[560px] text-[14px]">
              The terms below summarize the economics 1Oak Capital, LLC has quoted for the referenced transaction. Only the quoted
              economics are shown; full terms will follow in a formal Term Sheet.
            </p>

            <div className="border-t-2 border-[#191f10]">
              <div className="grid grid-cols-[190px_minmax(0,1fr)] gap-4 px-4 py-1.5 font-mono text-[10.5px] uppercase tracking-wider text-oak-sage">
                <div>Term</div>
                <div>Quoted</div>
              </div>
              {data.enabled.map((id, index) => {
                const term = TERMS.find((t) => t.id === id);
                if (!term) return null;
                return (
                  <div
                    key={id}
                    className={`grid grid-cols-1 items-baseline gap-x-4 gap-y-1 px-4 py-3 sm:grid-cols-[190px_minmax(0,1fr)_24px] ${
                      index % 2 === 0 ? "bg-[#f3f0eb]" : ""
                    }`}
                  >
                    <div className="font-semibold">{term.label}</div>
                    <div className="leading-8">{renderParts(term.parts(structure))}</div>
                    <button
                      type="button"
                      onClick={() => removeTerm(id)}
                      className="justify-self-end text-[16px] leading-none text-oak-sagelight hover:text-red-700"
                      aria-label={`Remove ${term.label}`}
                      title={`Remove "${term.label}" from this quote`}
                    >
                      ×
                    </button>
                  </div>
                );
              })}
              {data.enabled.length === 0 && (
                <div className="px-4 py-6 text-center text-[13px] text-oak-sagelight">No line items. Add one below.</div>
              )}
              <div className="border-t-2 border-[#191f10]" />
            </div>

            <div className="mt-3">
              <button
                type="button"
                onClick={() => setAddLineOpen((o) => !o)}
                className="rounded-md border border-oak-line bg-card px-3 py-1.5 font-sans text-[12px] font-semibold text-oak-sage hover:border-oak-sage hover:text-oak-ink"
              >
                {addLineOpen ? "Close" : "+ Add line item"}
              </button>
              {addLineOpen && (
                <div className="mt-2 rounded-lg border border-oak-line bg-card p-3 font-sans">
                  {available.length === 0 ? (
                    <div className="text-[12.5px] text-oak-sagelight">Every line item is already on this quote.</div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {available.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => addTerm(t)}
                          title={t.hint}
                          className={`${pillBase} border-oak-line bg-card text-oak-sage hover:border-oak-sage hover:text-oak-ink`}
                        >
                          <span className="text-[14px] leading-none">+</span>
                          {t.label}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="mt-2 text-[11.5px] text-oak-sagelight">
                    Lines that don't usually apply to this loan structure (a refinance has no construction budget or Max LTARV) start off the quote — add any line a deal needs.
                  </div>
                </div>
              )}
            </div>

            <div className="mt-7 grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-[190px_minmax(0,1fr)]">
              <div className="px-4 pt-1 font-semibold">Other terms</div>
              <div className="flex flex-col gap-2 font-sans">
                {data.otherTerms.map((text, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <textarea
                      rows={2}
                      value={text}
                      aria-label={`Other term ${i + 1}`}
                      placeholder="e.g. Minimum interest, prepayment, guaranty, cross-collateral..."
                      onChange={(e) =>
                        update((d) => ({ ...d, otherTerms: d.otherTerms.map((t, j) => (j === i ? e.target.value : t)) }))
                      }
                      className={`w-full rounded border px-2 py-1.5 text-[14px] text-oak-ink focus:border-oak-dark focus:outline-none ${
                        text.trim() ? filledTone : optionalTone
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => update((d) => ({ ...d, otherTerms: d.otherTerms.filter((_, j) => j !== i) }))}
                      className="pt-1 text-[16px] leading-none text-oak-sagelight hover:text-red-700"
                      aria-label={`Remove other term ${i + 1}`}
                    >
                      ×
                    </button>
                  </div>
                ))}
                <div>
                  <button
                    type="button"
                    onClick={() => update((d) => ({ ...d, otherTerms: [...d.otherTerms, ""] }))}
                    className="rounded-md border border-oak-line bg-card px-3 py-1.5 text-[12px] font-semibold text-oak-sage hover:border-oak-sage hover:text-oak-ink"
                  >
                    + Add other term
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-9 border-t border-oak-line pt-6 font-sans">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-oak-sage">Items required</div>
                  <h3 className="font-serif text-[24px] font-normal leading-tight text-oak-ink">Needed prior to Term Sheet submittal</h3>
                </div>
                <div className="text-right text-[12px] text-oak-sage">
                  <span className="font-semibold text-oak-ink">{outstanding}</span> outstanding ·{" "}
                  <span className="font-semibold text-oak-ink">{data.items.length - outstanding}</span> received
                </div>
              </div>
              <p className="mt-1 text-[12.5px] text-oak-sagelight">
                Click an item to mark it received. Outstanding items are listed on the PDF.
              </p>

              <div className="mt-3 flex flex-wrap gap-2">
                {data.items.length === 0 && <span className="text-[13px] text-oak-sagelight">No items yet. Add from the list or type your own.</span>}
                {data.items.map((it) => (
                  <span
                    key={it.id}
                    className={`${pillBase} ${
                      it.received ? "border-oak-sage/40 bg-oak-sage/10 text-oak-sage" : "border-oak-gold bg-oak-goldlight/50 text-oak-ink"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        update((d) => ({ ...d, items: d.items.map((x) => (x.id === it.id ? { ...x, received: !x.received } : x)) }))
                      }
                      className="flex items-center gap-1.5 text-left"
                      aria-pressed={it.received}
                      title={it.received ? "Received — click to mark outstanding" : "Outstanding — click to mark received"}
                    >
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border text-[10px] leading-none ${
                          it.received ? "border-oak-sage bg-oak-sage text-white" : "border-oak-sagelight bg-card text-transparent"
                        }`}
                      >
                        ✓
                      </span>
                      <span className={it.received ? "line-through opacity-70" : ""}>{it.label}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => update((d) => ({ ...d, items: d.items.filter((x) => x.id !== it.id) }))}
                      className="text-[14px] leading-none text-oak-sagelight hover:text-red-700"
                      aria-label={`Remove ${it.label}`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <input
                  value={customItem}
                  onChange={(e) => setCustomItem(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addCustomItem();
                    }
                  }}
                  placeholder="Type your own item and press Enter"
                  className="min-w-[260px] flex-1 rounded-md border border-oak-line bg-card px-3 py-1.5 text-[13px] focus:border-oak-sage focus:outline-none"
                />
                <button
                  type="button"
                  onClick={addCustomItem}
                  disabled={!customItem.trim()}
                  className="rounded-md border border-oak-line bg-card px-3 py-1.5 text-[12px] font-semibold text-oak-sage hover:border-oak-sage hover:text-oak-ink disabled:opacity-40"
                >
                  Add
                </button>
                <button
                  type="button"
                  onClick={() => setCatalogOpen((o) => !o)}
                  className="rounded-md border border-oak-line bg-card px-3 py-1.5 text-[12px] font-semibold text-oak-sage hover:border-oak-sage hover:text-oak-ink"
                >
                  {catalogOpen ? "Hide item list" : "Browse item list"}
                </button>
                {missingSuggested.length > 0 && (
                  <button
                    type="button"
                    onClick={() => addItems(missingSuggested)}
                    className="rounded-md border border-oak-gold bg-oak-goldlight/40 px-3 py-1.5 text-[12px] font-semibold text-oak-ink hover:brightness-95"
                    title={`Adds the usual items for a ${structure.label} loan`}
                  >
                    + Add all suggested ({missingSuggested.length})
                  </button>
                )}
              </div>

              {catalogOpen && (
                <div className="mt-3 rounded-lg border border-oak-line bg-card p-4">
                  <label className="mb-3 flex items-center gap-2 text-[12px] text-oak-sage">
                    <input
                      type="checkbox"
                      checked={showAllItems}
                      onChange={(e) => setShowAllItems(e.target.checked)}
                      className="h-3.5 w-3.5 accent-oak-dark"
                    />
                    Show items for other loan types too
                  </label>
                  <div className="flex flex-col gap-4">
                    {ITEM_GROUPS.map((g) => {
                      const items = g.items.filter((it) => showAllItems || itemApplies(it, structure));
                      if (items.length === 0) return null;
                      return (
                        <div key={g.group}>
                          <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-oak-sage">{g.group}</div>
                          <div className="flex flex-wrap gap-2">
                            {items.map((it) => {
                              const added = haveLabels.has(it.label);
                              return (
                                <button
                                  key={it.label}
                                  type="button"
                                  disabled={added}
                                  onClick={() => addItems([it.label])}
                                  className={`${pillBase} ${
                                    added
                                      ? "cursor-default border-oak-line bg-foreground/[0.03] text-oak-sagelight"
                                      : "border-oak-line bg-card text-oak-sage hover:border-oak-sage hover:text-oak-ink"
                                  } ${!itemApplies(it, structure) ? "opacity-70" : ""}`}
                                >
                                  <span className="text-[13px] leading-none">{added ? "✓" : "+"}</span>
                                  {it.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <label className="mt-4 flex items-center gap-2 text-[12.5px] text-oak-sage">
                <input
                  type="checkbox"
                  checked={data.includeItems}
                  onChange={(e) => update((d) => ({ ...d, includeItems: e.target.checked }))}
                  className="h-3.5 w-3.5 accent-oak-dark"
                />
                List outstanding items on the PDF
              </label>
            </div>

            <div className="mt-8 border-l-[3px] border-[#e4c386] bg-[#f3f0eb] px-5 py-4 font-sans">
              <div className="font-mono text-[10.5px] uppercase tracking-wider text-oak-sage">Please note</div>
              <p className="mt-1 text-[12.5px] leading-relaxed text-oak-sage">
                This soft quote is a non-binding indication of terms and is not a commitment to lend. Any loan remains subject to
                satisfactory underwriting, appraisal, title, sponsor review and final credit approval, and to execution of a formal Term
                Sheet and loan documents. Quoted terms may change based on due diligence or market conditions.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-3 border-t-[3px] border-[#e4c386] bg-[#191f10] px-6 py-4 sm:px-10">
            <div>
              <div className="font-serif text-[16px] font-bold text-[#fafaf8]">1Oak Capital, LLC</div>
              <div className="text-[12px] text-[#a5a596]">P.O. Box 393, Farmington, NM 87499</div>
            </div>
            <div className="text-right">
              <div className="text-[12px] text-[#cdcdc3]">(720) 555-0100 · originations@example.com · 1oaklending.com</div>
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#e4c386]">
                Strategic Capital. Creative Solutions. Investor Driven.
              </div>
            </div>
          </div>
        </div>
      </div>
    </QCtx.Provider>
  );
}
