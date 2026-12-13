// The full deal-record tabs from the live portal (Overview form, Valuation & Underwriting, Soft Quote, Term Sheet),
// running on the demo's deals through the in-memory API in ./api.
import { useCallback, useMemo } from "react";
import type { Deal } from "../data/model";
import { useStore } from "../store";
import { configureApi } from "./api";
import { applyLeadPatch, exampleUnderwriting, extrasFor, toLead } from "./bridge";
import type { Lead } from "./types";
import { useAddresses } from "./utils/addresses";
import { DealOverviewForm } from "./components/DealOverviewForm";
import { UnderwritingTab } from "./components/underwriting/UnderwritingTab";
import { SoftQuoteTab } from "./components/SoftQuoteTab";
import { TermSheetTab } from "./components/TermSheetTab";

function useLead(deal: Deal) {
  const s = useStore();
  // Point the in-memory API at the current deals and user on every render, so saves always see the latest state
  configureApi({
    user: s.user,
    getLead: (id) => toLead(s.deals.find((d) => d.id === id) ?? deal),
    patchLead: (id, patch) => applyLeadPatch(s.deals.find((d) => d.id === id) ?? deal, patch, s.updateDeal),
    seedUnderwriting: (id) => {
      const d = s.deals.find((x) => x.id === id) ?? deal;
      return exampleUnderwriting(d, extrasFor(d));
    },
  });
  const lead = useMemo(() => toLead(deal), [deal, extrasFor(deal).updated_at]);
  // Deal changes flow back through the store; nothing else to do with the returned record
  const onUpdated = useCallback((_: Lead) => {}, []);
  return { lead, onUpdated, user: s.user };
}

export function FullOverviewForm({ deal }: { deal: Deal }) {
  const { lead, onUpdated } = useLead(deal);
  const { addresses, commit, error } = useAddresses(lead, onUpdated);
  return <DealOverviewForm lead={lead} onUpdated={onUpdated} addresses={addresses} commitAddresses={commit} addressError={error} />;
}

export function UnderwritingPane({ deal }: { deal: Deal }) {
  const { lead, onUpdated, user } = useLead(deal);
  return <UnderwritingTab key={lead.id} lead={lead} currentUser={user} onLeadUpdated={onUpdated} />;
}

export function SoftQuotePane({ deal }: { deal: Deal }) {
  const { lead, user } = useLead(deal);
  return <SoftQuoteTab key={lead.id} lead={lead} currentUser={user} />;
}

export function TermSheetPane({ deal }: { deal: Deal }) {
  const { lead } = useLead(deal);
  return <TermSheetTab key={lead.id} lead={lead} />;
}
