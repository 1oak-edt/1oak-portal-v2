// The 1Oak Portal demo store. Everything lives in memory: changes last until the page reloads.
// The internal "User" view is the nexus; partner and client portals read the same records, filtered to their slice.
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import {
  ESCROW_TEMPLATE, SUBMISSION_DOCS, TEAM_NAMES, addMonths, isoDay, suTotals, today,
  type Submission, type SubmissionFile,
  type Access, type Affiliate, type CalEvent, type Alert, type Client, type Comment, type Deal, type DealDoc, type DealTab, type Draw, type DrawStatus, type InboxLead,
  type Loan, type NplDeal, type NplStage, type Partner, type Participation, type ParticipationStatus, type Payment, type Stage, type StageChange, type Task,
} from './data/model'
import {
  buildLedger, seedAffiliates, seedAlerts, seedClients, seedComments, seedDeals, seedDocs, seedHistory, seedInbox, seedLoans, seedNpl,
  seedEvents, seedParticipations, seedPartners, seedSubmissions, seedTasks,
} from './data/seed'
import { carryIntoDeal } from './orig/bridge'

export type View = 'overview' | 'npl' | 'inbox' | 'lost' | 'tasks' | 'calendar' | 'prospecting' | 'partners' | 'affiliates' | 'clients'
export type PortalView = 'home' | 'opportunities' | 'positions' | 'statements' | 'loans' | 'draws' | 'documents' | 'submit' | 'submissions'

let seq = 1000
const uid = (p: string) => `${p}${++seq}`
const now = () => new Date().toISOString()

function useValue() {
  const [access, setAccess] = useState<Access | null>(null)
  const [view, setViewRaw] = useState<View>('overview')
  const [portalView, setPortalView] = useState<PortalView>('home')
  const [deals, setDeals] = useState<Deal[]>(seedDeals)
  const [npl, setNpl] = useState<NplDeal[]>(seedNpl)
  const [inbox, setInbox] = useState<InboxLead[]>(seedInbox)
  const [tasks, setTasks] = useState<Task[]>(seedTasks)
  const [events, setEvents] = useState<CalEvent[]>(seedEvents)
  // A calendar event being created or edited, from anywhere in the portal (null: no editor open)
  const [eventDraft, setEventDraft] = useState<Partial<CalEvent> | null>(null)
  const [comments, setComments] = useState<Comment[]>(seedComments)
  const [history, setHistory] = useState<StageChange[]>(seedHistory)
  const [docs, setDocs] = useState<DealDoc[]>(seedDocs)
  const [alerts, setAlerts] = useState<Alert[]>(seedAlerts)
  const [affiliates, setAffiliates] = useState<Affiliate[]>(seedAffiliates)
  const [partners, setPartners] = useState<Partner[]>(seedPartners)
  const [participations, setParticipations] = useState<Participation[]>(seedParticipations)
  const [clients, setClients] = useState<Client[]>(seedClients)
  const [loans, setLoans] = useState<Loan[]>(seedLoans)
  const [submissions, setSubmissions] = useState<Submission[]>(seedSubmissions)
  const [open, setOpen] = useState<{ id: string; tab: DealTab } | null>(null)
  const [partnerId, setPartnerId] = useState<string | null>(null)
  const [clientId, setClientId] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  // A team member previewing a partner's or client's portal
  const [preview, setPreview] = useState<Access | null>(null)

  const user = access?.kind === 'user' ? access.name : access?.kind === 'partner' ? partners.find((p) => p.id === access.id)?.contact ?? 'Partner' : access?.kind === 'client' ? clients.find((c) => c.id === access.id)?.contact ?? 'Client' : access?.kind === 'affiliate' ? affiliates.find((a) => a.id === access.id)?.contact ?? 'Affiliate' : ''
  const notify = (msg: string) => { setToast(msg); window.setTimeout(() => setToast((t) => (t === msg ? null : t)), 3200) }
  const pushAlert = (message: string, deal_id: string | null, by = user) => setAlerts((a) => [{ id: uid('a'), message, deal_id, by, at: now(), read: false }, ...a])
  const log = (deal_id: string, from: Stage | null, to: Stage) => setHistory((h) => [...h, { id: uid('h'), deal_id, from, to, by: user, at: now() }])

  const ledger = useMemo(() => buildLedger(participations, loans, partners), [participations, loans, partners])

  const metrics = useMemo(() => {
    const live = deals.filter((d) => ['Intake', 'Qualified', 'Submitted', 'Escrow'].includes(d.stage))
    const financed = deals.filter((d) => d.stage === 'Financed')
    const funded = loans.filter((l) => l.status === 'Funded' || l.status === 'Extended')
    const partnerFunded = participations.filter((p) => p.status === 'Funded').reduce((a, p) => a + p.amount, 0)
    const committedPartner = participations.filter((p) => p.status === 'Committed' || p.status === 'Indicated').reduce((a, p) => a + p.amount, 0)
    return {
      pipeline: live.reduce((a, d) => a + d.loan_amount, 0),
      liveCount: live.length,
      escrow: deals.filter((d) => d.stage === 'Escrow'),
      financedAmount: financed.reduce((a, d) => a + d.loan_amount, 0),
      financedCount: financed.length,
      book: funded.reduce((a, l) => a + l.principal, 0),
      partnerFunded, committedPartner,
      closedOut: deals.filter((d) => d.stage === 'Disqualified' || d.stage === 'Lost').length,
      avgDeal: live.length ? live.reduce((a, d) => a + d.loan_amount, 0) / live.length : 0,
      byStage: (['Intake', 'Qualified', 'Submitted', 'Escrow', 'Financed'] as Stage[]).map((s) => ({ stage: s, count: deals.filter((d) => d.stage === s).length, total: deals.filter((d) => d.stage === s).reduce((a, d) => a + d.loan_amount, 0) })),
    }
  }, [deals, loans, participations])

  // ---- loan files: a deal that reaches Escrow gets a client and a loan file on the Clients tab
  function ensureClient(d: Deal): string {
    if (d.client_id && clients.some((c) => c.id === d.client_id)) return d.client_id
    const existing = clients.find((c) => c.name.toLowerCase() === d.borrower.toLowerCase())
    if (existing) { setDeals((ds) => ds.map((x) => (x.id === d.id ? { ...x, client_id: existing.id } : x))); return existing.id }
    const id = uid('cl')
    setClients((cs) => [...cs, { id, name: d.borrower, kind: 'Borrower', contact: d.contact_name || 'Primary contact', email: d.contact_email, phone: d.contact_phone, city: d.city, state: d.state, since: today(), owner: d.assigned_to, notes: `Created from the pipeline when ${d.property} went to escrow.` }])
    setDeals((ds) => ds.map((x) => (x.id === d.id ? { ...x, client_id: id } : x)))
    return id
  }
  function openLoanFile(d: Deal): Loan {
    const found = loans.find((l) => l.deal_id === d.id)
    if (found) return found
    const client_id = ensureClient(d)
    const close = d.expected_close ?? isoDay(21)
    const ln: Loan = {
      id: uid('ln'), deal_id: d.id, client_id, loan_no: `1OAK-2026-${String(36 + loans.length).padStart(3, '0')}`, status: 'Escrow',
      principal: d.loan_amount, rate: d.rate, term_months: d.term_months, points: d.points, default_rate: 18,
      close_date: close, first_payment: addMonths(close.slice(0, 8) + '01', 1), maturity: addMonths(close, d.term_months),
      extension: { options: 1, months: 6, fee_pct: 0.5, used: 0 }, interest_reserve: Math.round((d.loan_amount * d.rate) / 100 / 2), holdback: 0,
      borrower_bank: { bank: '', account: '', routing: '', autopay: false, verified: false },
      title: { company: '', officer: '', phone: '', file_no: '', wire_verified: false },
      draws: [], payments: [], escrow: ESCROW_TEMPLATE.map((e) => ({ ...e, done: e.key === 'ts' })),
    }
    setLoans((ls) => [...ls, ln])
    return ln
  }
  function schedule(l: Loan, close: string): Payment[] {
    const monthly = Math.round((l.principal * l.rate) / 100 / 12)
    return Array.from({ length: l.term_months }, (_, i) => {
      const due = addMonths(close.slice(0, 8) + '01', i + 1)
      return { id: uid('pay'), due, interest: monthly, principal: i === l.term_months - 1 ? l.principal : 0, status: i === 0 ? 'Due' : 'Upcoming', paid_on: null } as Payment
    })
  }
  function fundLoan(dealId: string) {
    const close = today()
    setLoans((ls) => ls.map((l) => (l.deal_id === dealId && l.status === 'Escrow' ? { ...l, status: 'Funded', close_date: close, first_payment: addMonths(close.slice(0, 8) + '01', 1), maturity: addMonths(close, l.term_months), payments: schedule(l, close), escrow: l.escrow.map((e) => ({ ...e, done: true })) } : l)))
    setParticipations((ps) => ps.map((p) => (p.deal_id === dealId && p.status === 'Committed' ? { ...p, status: 'Funded', funded_on: close } : p.deal_id === dealId && p.status === 'Indicated' ? { ...p, status: 'Declined' } : p)))
  }

  function changeStage(id: string, stage: Stage, reason?: string) {
    const d = deals.find((x) => x.id === id)
    if (!d || d.stage === stage) return
    setDeals((ds) => ds.map((x) => (x.id === id ? { ...x, stage, prior_stage: x.stage, lost_reason: reason ?? (stage === 'Disqualified' || stage === 'Lost' ? x.lost_reason : null), idle: false, stage_changed_at: now() } : x)))
    log(id, d.stage, stage)
    if (stage === 'Escrow') { const ln = openLoanFile({ ...d, stage }); notify(`${d.property} is in escrow. Loan file ${ln.loan_no} opened on the Clients tab.`) }
    else if (stage === 'Financed') { if (!loans.some((l) => l.deal_id === id)) openLoanFile(d); window.setTimeout(() => fundLoan(id), 0); notify(`${d.property} funded. Servicing starts and committed partner capital is marked funded.`); pushAlert(`${d.property} funded for ${d.borrower}`, id) }
    else notify(`Moved to ${stage}`)
  }

  return {
    access, preview, user, view, portalView, submissions, deals, npl, inbox, tasks, comments, history, docs, alerts, affiliates, partners, participations, clients, loans, ledger, metrics, open, partnerId, clientId, toast,
    notify, pushAlert, assignees: TEAM_NAMES,
    signIn: (a: Access) => { setAccess(a); setViewRaw('overview'); setPortalView('home'); setOpen(null); setPartnerId(null); setClientId(null) },
    signOut: () => { setAccess(null); setOpen(null); setPreview(null) },
    startPreview: (a: Access) => { setPreview(a); setPortalView('home'); setOpen(null) },
    endPreview: () => setPreview(null),
    setView: (v: View) => { setViewRaw(v); setPartnerId(null); setClientId(null) },
    setPortalView,
    // ---- deal record
    openDeal: (id: string, tab: DealTab = 'overview') => setOpen({ id, tab }),
    setDealTab: (tab: DealTab) => setOpen((o) => (o ? { ...o, tab } : o)),
    closeDeal: () => setOpen(null),
    openPartner: (id: string) => { setViewRaw('partners'); setClientId(null); setPartnerId(id); setOpen(null) },
    closePartner: () => setPartnerId(null),
    openClient: (id: string) => { setViewRaw('clients'); setPartnerId(null); setClientId(id); setOpen(null) },
    closeClient: () => setClientId(null),

    // ---- deals
    addDeal: (d: Partial<Deal> & Pick<Deal, 'borrower' | 'property'>) => {
      const deal: Deal = {
        id: uid('d'), contact_name: '', contact_email: '', contact_phone: '', city: '', state: '', lat: null, lng: null, asset_class: 'Multifamily', loan_type: 'Bridge', loan_amount: 0, purchase_price: null, value: 0,
        rate: 11.5, term_months: 18, points: 2, exit_strategy: 'Refinance', stage: 'Intake', prior_stage: null, lost_reason: null, idle: false, important: false, assigned_to: user, source: 'Direct', affiliate_id: null, client_id: null,
        created_at: now(), stage_changed_at: now(), expected_close: null, summary: '', highlights: [], shared_with: [], ...d,
      }
      setDeals((ds) => [deal, ...ds])
      log(deal.id, null, 'Intake')
      return deal
    },
    updateDeal: (id: string, patch: Partial<Deal>) => setDeals((ds) => ds.map((d) => (d.id === id ? { ...d, ...patch } : d))),
    changeStage,
    reactivate: (id: string) => { const d = deals.find((x) => x.id === id); if (d) changeStage(id, d.prior_stage && d.prior_stage !== d.stage ? d.prior_stage : 'Intake') },
    toggleImportant: (id: string) => setDeals((ds) => ds.map((d) => (d.id === id ? { ...d, important: !d.important } : d))),
    toggleIdle: (id: string) => setDeals((ds) => ds.map((d) => (d.id === id ? { ...d, idle: !d.idle, idle_since: d.idle ? null : now() } : d))),
    trackForNpl: (id: string) => changeStage(id, 'NPL Eligibility'),
    convertToNpl: (id: string) => {
      const d = deals.find((x) => x.id === id)
      if (!d) return
      setNpl((n) => [{ id: uid('n'), property: d.property, city: d.city, state: d.state, lat: d.lat, lng: d.lng, asset_class: d.asset_class, seller: 'Current lender', upb: d.loan_amount, bid: null, value: d.value, loan_status: 'Non-Performing', lien: '1st Lien', foreclosure: 'None', stage: 'Intake', assigned_to: d.assigned_to, created_at: now(), notes: `Converted from the pipeline deal for ${d.borrower}.` }, ...n])
      setDeals((ds) => ds.filter((x) => x.id !== id))
      notify('Converted to a note in the NPL pipeline')
    },
    shareDeal: (id: string, partnerIds: string[]) => {
      const d = deals.find((x) => x.id === id)
      setDeals((ds) => ds.map((x) => (x.id === id ? { ...x, shared_with: partnerIds } : x)))
      notify(partnerIds.length ? `${d?.property ?? 'Deal'} is in ${partnerIds.length} partner opportunity stream${partnerIds.length === 1 ? '' : 's'}` : 'Removed from every partner stream')
    },

    // ---- NPL
    moveNpl: (id: string, stage: NplStage) => setNpl((n) => n.map((x) => (x.id === id ? { ...x, stage } : x))),
    addNpl: (x: Omit<NplDeal, 'id' | 'created_at'>) => setNpl((n) => [{ ...x, id: uid('n'), created_at: now() }, ...n]),
    updateNpl: (id: string, patch: Partial<NplDeal>) => setNpl((n) => n.map((x) => (x.id === id ? { ...x, ...patch } : x))),

    // ---- leads inbox
    addInbox: (l: Omit<InboxLead, 'id' | 'at' | 'status' | 'assignee'>) => { setInbox((i) => [{ ...l, id: uid('i'), at: now(), status: 'New', assignee: null }, ...i]); pushAlert(`New deal submitted by ${l.name}${l.company ? ` (${l.company})` : ''}`, null, l.name) },
    updateInbox: (id: string, patch: Partial<InboxLead>) => setInbox((i) => i.map((x) => (x.id === id ? { ...x, ...patch } : x))),

    // ---- affiliate deal packages
    // A broker submits a full package from their portal: it lands in the Leads inbox, tagged to the affiliate
    submitPackage: (p: Omit<Submission, 'id' | 'ref' | 'at' | 'inbox_id'>) => {
      const aff = affiliates.find((a) => a.id === p.affiliate_id)
      const id = uid('sub')
      const inbox_id = uid('i')
      const ref = `AFF-${2400 + submissions.length + 1}`
      const sub: Submission = { ...p, id, ref, at: now(), inbox_id }
      setSubmissions((xs) => [sub, ...xs])
      setInbox((i) => [{
        id: inbox_id, name: p.borrower.contact, company: p.borrower.entity, email: p.borrower.email, phone: p.borrower.phone, source: 'Affiliate', affiliate_id: p.affiliate_id,
        loan_amount: p.request.loan_amount, asset_class: p.property.asset_class, loan_type: p.request.loan_type, city: p.property.city, state: p.property.state,
        message: `${p.property.address}. ${p.narrative}`, status: 'New', assignee: aff?.owner ?? null, at: now(), submission_id: id, deal_id: null,
      }, ...i])
      setAffiliates((as) => as.map((a) => (a.id === p.affiliate_id ? { ...a, last_touch: now() } : a)))
      pushAlert(`${aff?.company ?? 'An affiliate'} submitted a deal package: ${p.property.address}, ${p.property.city} (${'$' + p.request.loan_amount.toLocaleString()})`, null, p.submitted_by)
      return ref
    },
    // Documents added to a package after it was sent. If the lead is already a deal, they go straight into its Data Room.
    addPackageFiles: (subId: string, key: string, files: SubmissionFile[]) => {
      const sub = submissions.find((x) => x.id === subId)
      if (!sub) return
      setSubmissions((xs) => xs.map((x) => (x.id === subId ? { ...x, docs: x.docs.map((d) => (d.key === key ? { ...d, files: [...d.files, ...files], missing_reason: null, missing_note: '' } : d)) } : x)))
      const lead = inbox.find((i) => i.id === sub.inbox_id)
      const def = SUBMISSION_DOCS.find((d) => d.key === key)
      if (lead?.deal_id && def) {
        setDocs((ds) => [...files.map((f) => ({ id: uid('f'), deal_id: lead.deal_id!, name: f.name, category: def.category, size: f.size, by: sub.submitted_by, at: now(), from_package: true })), ...ds])
        pushAlert(`${sub.submitted_by} added ${files.length} file${files.length === 1 ? '' : 's'} (${def.label}) to the ${sub.property.address} Data Room`, lead.deal_id, sub.submitted_by)
      } else pushAlert(`${sub.submitted_by} added ${def?.label ?? 'documents'} to package ${sub.ref}`, null, sub.submitted_by)
    },
    // Converting a package lead into a deal: the pre data room, the sources & uses and the missing-item explanations come along
    carryPackage: (inboxId: string, deal: Deal) => {
      const lead = inbox.find((i) => i.id === inboxId)
      setInbox((i) => i.map((x) => (x.id === inboxId ? { ...x, status: 'Converted', deal_id: deal.id } : x)))
      const sub = lead?.submission_id ? submissions.find((x) => x.id === lead.submission_id) : null
      if (!sub) return
      const files = sub.docs.flatMap((d) => d.files.map((f) => ({ f, def: SUBMISSION_DOCS.find((x) => x.key === d.key)! })))
      setDocs((ds) => [...files.map(({ f, def }) => ({ id: uid('f'), deal_id: deal.id, name: f.name, category: def.category, size: f.size, by: sub.submitted_by, at: sub.at, from_package: true })), ...ds])
      const purchase = sub.request.purchase_price || null
      const value = sub.request.as_is_value || purchase || 0
      setDeals((ds) => ds.map((d) => (d.id === deal.id ? { ...d, sources_uses: sub.sources_uses.map((r) => ({ ...r })), purchase_price: d.purchase_price ?? purchase, value: d.value || value, term_months: sub.request.term_months || d.term_months, exit_strategy: sub.request.exit_strategy || d.exit_strategy, expected_close: sub.request.close_by || d.expected_close } : d)))
      const t = suTotals(sub.sources_uses)
      const equity = sub.sources_uses.filter((r) => r.side === 'source' && /equity/i.test(r.label)).reduce((a, r) => a + r.amount, 0)
      const map: Record<string, string> = { 'Existing debt payoff': 'Lien Pay-Off', 'Renovation / CapEx': 'Renovation', 'Construction hard costs': 'Construction', 'Construction soft costs': 'Construction', 'Interest reserve': 'Interest Reserve', 'Broker / origination fees': 'Broker Fees', 'Legal & title': 'Legal Fees' }
      const proceeds = Object.values(sub.sources_uses.filter((r) => r.side === 'use' && map[r.label]).reduce<Record<string, { category: string; amount: number }>>((acc, r) => { const c = map[r.label]; acc[c] = { category: c, amount: (acc[c]?.amount ?? 0) + r.amount }; return acc }, {}))
      carryIntoDeal(deal.id, { sponsor_names: sub.borrower.sponsors.split(/,|&| and /).map((x) => x.trim()).filter(Boolean), equity_contribution: equity || null, use_of_proceeds: proceeds, year_built: sub.property.year_built })
      const missing = sub.docs.filter((d) => !d.files.length && d.missing_reason).map((d) => `${SUBMISSION_DOCS.find((x) => x.key === d.key)?.label}: ${d.missing_reason}${d.missing_note ? ` (${d.missing_note})` : ''}`)
      setComments((c) => [...c, { id: uid('c'), deal_id: deal.id, author: sub.submitted_by, at: sub.at, body: `Package ${sub.ref} from ${affiliates.find((a) => a.id === sub.affiliate_id)?.company}. ${files.length} file${files.length === 1 ? '' : 's'} moved into the Data Room. Sources & uses ${t.balanced ? 'balance' : 'do not balance'} at ${'$' + Math.round(t.uses).toLocaleString()}.${missing.length ? ` Not provided: ${missing.join('; ')}.` : ''}` }])
      notify(`${files.length} package file${files.length === 1 ? '' : 's'} and the sources & uses carried into the deal`)
    },
    updateSourcesUses: (dealId: string, rows: Deal['sources_uses']) => setDeals((ds) => ds.map((d) => (d.id === dealId ? { ...d, sources_uses: rows } : d))),

    // ---- tasks, comments, docs, alerts
    // ---- calendar
    events, eventDraft,
    // Opens the event editor, prefilled (e.g. a deal and "Term Sheet" from a deal card)
    planEvent: (draft: Partial<CalEvent>) => setEventDraft(draft),
    closeEventEditor: () => setEventDraft(null),
    saveEvent: (e: Partial<CalEvent> & Pick<CalEvent, 'kind' | 'title' | 'date' | 'assignees'>) => {
      if (e.id && events.some((x) => x.id === e.id)) setEvents((es) => es.map((x) => (x.id === e.id ? { ...x, ...e } as CalEvent : x)))
      else {
        const ev: CalEvent = { deliverable: null, time: null, mins: null, deal_id: null, inbox_id: null, prospect_id: null, partner_id: null, client_id: null, note: '', done: false, created_by: user, created_at: now(), ...e, id: uid('ev') }
        setEvents((es) => [...es, ev])
        const others = ev.assignees.filter((a) => a !== user)
        if (others.length) pushAlert(`${user} put "${ev.title}" on ${others.join(' and ')}'s calendar for ${new Date(`${ev.date}T12:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`, ev.deal_id)
      }
      setEventDraft(null)
    },
    toggleEvent: (id: string) => setEvents((es) => es.map((x) => (x.id === id ? { ...x, done: !x.done } : x))),
    removeEvent: (id: string) => { setEvents((es) => es.filter((x) => x.id !== id)); setEventDraft(null) },
    // A lead converted into a deal keeps its deadlines: they move onto the new deal
    relinkLeadEvents: (inbox_id: string, deal_id: string) => setEvents((es) => es.map((x) => (x.inbox_id === inbox_id ? { ...x, inbox_id: null, deal_id } : x))),
    moveEvent: (id: string, date: string) => setEvents((es) => es.map((x) => (x.id === id ? { ...x, date } : x))),
    addTask: (t: { title: string; deal_id: string | null; assignee: string | null; due?: string | null }) => setTasks((ts) => [{ id: uid('t'), status: 'Open', created_at: now(), due: t.due ?? null, ...t }, ...ts]),
    toggleTask: (id: string) => setTasks((ts) => ts.map((t) => (t.id === id ? { ...t, status: t.status === 'Open' ? 'Done' : 'Open' } : t))),
    assignTask: (id: string, assignee: string | null) => setTasks((ts) => ts.map((t) => (t.id === id ? { ...t, assignee } : t))),
    addComment: (deal_id: string, body: string) => setComments((c) => [...c, { id: uid('c'), deal_id, author: user, body, at: now() }]),
    addDoc: (deal_id: string, name: string, category: string, size: string) => setDocs((d) => [{ id: uid('f'), deal_id, name, category, size, by: user, at: now() }, ...d]),
    removeDoc: (id: string) => setDocs((d) => d.filter((x) => x.id !== id)),
    readAlert: (id: string) => setAlerts((a) => a.map((x) => (x.id === id ? { ...x, read: true } : x))),
    readAllAlerts: () => setAlerts((a) => a.map((x) => ({ ...x, read: true }))),

    // ---- affiliates
    addAffiliate: (a: Omit<Affiliate, 'id'>) => { const id = uid('af'); setAffiliates((x) => [...x, { ...a, id }]); return id },
    updateAffiliate: (id: string, patch: Partial<Affiliate>) => setAffiliates((x) => x.map((a) => (a.id === id ? { ...a, ...patch } : a))),

    // ---- partners and their capital
    addPartner: (p: Omit<Partner, 'id'>) => { const id = uid('p'); setPartners((x) => [...x, { ...p, id }]); return id },
    updatePartner: (id: string, patch: Partial<Partner>) => setPartners((x) => x.map((p) => (p.id === id ? { ...p, ...patch } : p))),
    addParticipation: (p: Omit<Participation, 'id' | 'at' | 'funded_on'>) => setParticipations((x) => [...x, { ...p, id: uid('pp'), at: now(), funded_on: p.status === 'Funded' ? today() : null }]),
    setParticipation: (id: string, patch: Partial<Participation>) => setParticipations((x) => x.map((p) => (p.id === id ? { ...p, ...patch, funded_on: patch.status === 'Funded' && !p.funded_on ? today() : p.funded_on } : p))),
    removeParticipation: (id: string) => setParticipations((x) => x.filter((p) => p.id !== id)),
    // From the partner portal: a soft indication on an opportunity
    indicateInterest: (deal_id: string, partner_id: string, amount: number, note: string) => {
      const d = deals.find((x) => x.id === deal_id)
      const p = partners.find((x) => x.id === partner_id)
      setParticipations((x) => {
        const existing = x.find((y) => y.deal_id === deal_id && y.partner_id === partner_id && (y.status === 'Indicated' || y.status === 'Declined'))
        if (existing) return x.map((y) => (y.id === existing.id ? { ...y, amount, note, status: 'Indicated', at: now() } : y))
        return [...x, { id: uid('pp'), deal_id, partner_id, amount, status: 'Indicated' as ParticipationStatus, partner_rate: p?.target_yield ?? 10, funded_on: null, at: now(), note }]
      })
      pushAlert(`${p?.name ?? 'A partner'} indicated ${'$' + amount.toLocaleString()} on ${d?.property ?? 'a deal'}`, deal_id, 'Partner portal')
    },

    // ---- clients and loan administration
    addClient: (c: Omit<Client, 'id'>) => { const id = uid('cl'); setClients((x) => [...x, { ...c, id }]); return id },
    updateClient: (id: string, patch: Partial<Client>) => setClients((x) => x.map((c) => (c.id === id ? { ...c, ...patch } : c))),
    openLoanFile,
    updateLoan: (id: string, patch: Partial<Loan>) => setLoans((ls) => ls.map((l) => (l.id === id ? { ...l, ...patch } : l))),
    toggleEscrow: (id: string, key: string) => setLoans((ls) => ls.map((l) => (l.id === id ? { ...l, escrow: l.escrow.map((e) => (e.key === key ? { ...e, done: !e.done } : e)) } : l))),
    addDraw: (id: string, d: Pick<Draw, 'line' | 'amount' | 'target'>) => setLoans((ls) => ls.map((l) => (l.id === id ? { ...l, draws: [...l.draws, { ...d, id: uid('dr'), n: l.draws.length + 1, status: 'Scheduled', funded_on: null, note: '' }] } : l))),
    setDrawStatus: (id: string, drawId: string, status: DrawStatus, note?: string) => setLoans((ls) => ls.map((l) => (l.id === id ? { ...l, draws: l.draws.map((d) => (d.id === drawId ? { ...d, status, note: note ?? d.note, funded_on: status === 'Funded' ? today() : d.funded_on } : d)) } : l))),
    recordPayment: (id: string, payId: string) => setLoans((ls) => ls.map((l) => {
      if (l.id !== id) return l
      const idx = l.payments.findIndex((p) => p.id === payId)
      return { ...l, payments: l.payments.map((p, i) => (p.id === payId ? { ...p, status: 'Paid', paid_on: today() } : i === idx + 1 && p.status === 'Upcoming' ? { ...p, status: 'Due' } : p)) }
    })),
    extendLoan: (id: string) => setLoans((ls) => ls.map((l) => (l.id === id && l.extension.used < l.extension.options ? { ...l, status: 'Extended', maturity: addMonths(l.maturity, l.extension.months), extension: { ...l.extension, used: l.extension.used + 1 } } : l))),
    fundLoan,
  }
}

export type Store = ReturnType<typeof useValue>
const Ctx = createContext<Store | null>(null)
export function StoreProvider({ children }: { children: ReactNode }) {
  return <Ctx.Provider value={useValue()}>{children}</Ctx.Provider>
}
export function useStore() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useStore must be used inside StoreProvider')
  return v
}

// Derived helpers shared by pages
export const dealCapital = (s: Store, dealId: string) => {
  const d = s.deals.find((x) => x.id === dealId)
  const parts = s.participations.filter((p) => p.deal_id === dealId && p.status !== 'Declined')
  const committed = parts.filter((p) => p.status === 'Committed' || p.status === 'Funded' || p.status === 'Repaid').reduce((a, p) => a + p.amount, 0)
  const indicated = parts.filter((p) => p.status === 'Indicated').reduce((a, p) => a + p.amount, 0)
  const total = d?.loan_amount ?? 0
  return { parts, committed, indicated, oakHold: Math.max(0, total - committed), total }
}
export const partnerTotals = (s: Store, partnerId: string) => {
  const parts = s.participations.filter((p) => p.partner_id === partnerId)
  const sum = (st: ParticipationStatus[]) => parts.filter((p) => st.includes(p.status)).reduce((a, p) => a + p.amount, 0)
  const partner = s.partners.find((p) => p.id === partnerId)
  const funded = sum(['Funded'])
  const committed = sum(['Committed'])
  const indicated = sum(['Indicated'])
  const ledger = s.ledger.filter((e) => e.partner_id === partnerId)
  const nextDue = ledger.filter((e) => e.kind === 'Interest distribution' && e.status !== 'Paid').sort((a, b) => a.date.localeCompare(b.date))
  const nextDate = nextDue[0]?.date
  const paidIncome = ledger.filter((e) => e.kind === 'Interest distribution' && e.status === 'Paid').reduce((a, e) => a + e.amount, 0)
  const fees = -ledger.filter((e) => e.kind === 'Processing fee').reduce((a, e) => a + e.amount, 0)
  const monthlyIncome = parts.filter((p) => p.status === 'Funded').reduce((a, p) => a + (p.amount * p.partner_rate) / 100 / 12, 0)
  const wavg = funded ? parts.filter((p) => p.status === 'Funded').reduce((a, p) => a + p.amount * p.partner_rate, 0) / funded : 0
  return {
    parts, funded, committed, indicated, available: Math.max(0, (partner?.commitment ?? 0) - funded - committed), ledger, nextDate,
    nextAmount: nextDate ? nextDue.filter((e) => e.date === nextDate).reduce((a, e) => a + e.amount, 0) : 0, paidIncome, fees, monthlyIncome, wavg,
    overdue: nextDue.filter((e) => e.status === 'Due').length,
  }
}
export const loanFor = (s: Store, dealId: string) => s.loans.find((l) => l.deal_id === dealId) ?? null
export const loanBalance = (l: Loan) => l.status === 'Paid off' ? 0 : l.principal - l.payments.filter((p) => p.status === 'Paid').reduce((a, p) => a + p.principal, 0)
export const drawnHoldback = (l: Loan) => l.draws.filter((d) => d.status === 'Funded').reduce((a, d) => a + d.amount, 0)
