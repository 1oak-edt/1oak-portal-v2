// In-memory stand-in for the live portal's API, covering only the calls the ported deal-record tabs make
// (underwriting, soft quote, term sheet, and saving deal fields). Everything resets on reload, like the rest of the demo.
import type { Lead, NewLeadInput } from "./types";
import type { Underwriting } from "./utils/underwriting";
import type { Deal } from "../data/model";
import { exampleUnderwriting, extrasFor } from "./bridge";
import type { SoftQuoteData } from "./utils/softQuote";
import type { TermSheetData } from "./utils/termSheet";
import { PALMARA_ID, PALMARA_TERM_SHEET, PALMARA_TS_SAVED, PALMARA_UW, PALMARA_UW_SAVED } from "../data/palmara";

type Saved<T> = { data: Partial<T> | null; updated_at: string | null; updated_by: string | null };

interface Bridge {
  user: string;
  getLead: (id: string) => Lead;
  patchLead: (id: string, patch: Partial<NewLeadInput>) => Lead;
  seedUnderwriting: (id: string) => Partial<Underwriting> | null;
}

let bridge: Bridge | null = null;
export const configureApi = (b: Bridge) => {
  bridge = b;
};
const need = () => {
  if (!bridge) throw new Error("Demo API not configured");
  return bridge;
};

const uwDocs = new Map<string, Saved<Underwriting>>();
const sqDocs = new Map<string, Saved<SoftQuoteData>>();
const tsDocs = new Map<string, Saved<TermSheetData>>();

// The deal copied from the live portal: its saved underwriting and term sheet, with who saved them and when
uwDocs.set(PALMARA_ID, { data: structuredClone(PALMARA_UW), ...PALMARA_UW_SAVED });
tsDocs.set(PALMARA_ID, { data: structuredClone(PALMARA_TERM_SHEET), ...PALMARA_TS_SAVED });

const tick = <T,>(v: T) => new Promise<T>((r) => window.setTimeout(() => r(v), 60));
const stamp = () => ({ updated_at: new Date().toISOString(), updated_by: need().user });

// Example underwriting is generated for a deal the first time it is opened, then kept for the session.
function uwFor(id: string): Saved<Underwriting> {
  let doc = uwDocs.get(id);
  if (!doc) {
    const data = need().seedUnderwriting(id);
    doc = { data, updated_at: data ? new Date(Date.now() - 3 * 86400000).toISOString() : null, updated_by: data ? "Griffin Hillier" : null };
    uwDocs.set(id, doc);
  }
  return doc;
}

export const api = {
  updateLead: (id: string, input: Partial<NewLeadInput>) => tick(need().patchLead(id, input)),

  getUnderwriting: (leadId: string) => tick(uwFor(leadId)),
  saveUnderwriting: (leadId: string, data: Underwriting) => {
    const s = stamp();
    uwDocs.set(leadId, { data, ...s });
    return tick(s);
  },

  getSoftQuote: (leadId: string) => tick(sqDocs.get(leadId) ?? { data: null, updated_at: null, updated_by: null }),
  saveSoftQuote: (leadId: string, data: SoftQuoteData) => {
    const s = stamp();
    sqDocs.set(leadId, { data, ...s });
    return tick(s);
  },

  getTermSheet: (leadId: string) => tick(tsDocs.get(leadId) ?? { data: null, updated_at: null, updated_by: null }),
  saveTermSheet: (leadId: string, data: TermSheetData) => {
    const s = stamp();
    tsDocs.set(leadId, { data, ...s });
    return tick(s);
  },
};

// Read synchronously by the demo (e.g. to know whether a soft quote or term sheet has been drafted yet)
// The underwriting behind a deal, read without waiting: what the team saved, or the example the record would open with.
// Partner memos read this, so they always show the same numbers as the team's Valuation & Underwriting tab.
export function underwritingNow(deal: Deal): Partial<Underwriting> {
  const saved = uwDocs.get(deal.id)?.data;
  if (saved) return saved;
  const data = exampleUnderwriting(deal, extrasFor(deal));
  uwDocs.set(deal.id, { data, updated_at: new Date(Date.now() - 3 * 86400000).toISOString(), updated_by: "Griffin Hillier" });
  return data;
}

export const hasSoftQuote = (id: string) => sqDocs.has(id);
export const termSheetNow = (id: string) => tsDocs.get(id) ?? null;
export const underwritingSavedNow = (id: string) => uwDocs.get(id) ?? null;
export const hasTermSheet = (id: string) => tsDocs.has(id);
