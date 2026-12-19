// 1Oak Portal v2 (demo): the shape of everything the portal holds. Every record in the demo is example data.

// ---------------------------------------------------------------- team and access
export const TEAM = [
  { name: 'Eric Thomas', title: 'Director of Originations' },
  { name: 'Griffin Hillier', title: 'Originations' },
  { name: 'Richie Guerra', title: 'Originations' },
  { name: 'Charlie Thomas', title: 'Managing Partner' },
  { name: 'Devin Hunter', title: 'Managing Director' },
  { name: 'Jeff Thomas', title: 'Managing Partner' },
] as const
// The associates who work Prospecting: its assignments, outreach blocks and metrics are theirs
export const ASSOCIATES = ['Eric Thomas', 'Griffin Hillier', 'Richie Guerra'] as const
export const TEAM_NAMES: string[] = TEAM.map((t) => t.name)
export const titleOf = (name: string) => TEAM.find((t) => t.name === name)?.title ?? '1Oak team'

// Who is signed in. "user" is the 1Oak team (the nexus of everything); partners and clients see their own slice.
export type Access = { kind: 'user'; name: string } | { kind: 'partner'; id: string } | { kind: 'client'; id: string } | { kind: 'affiliate'; id: string }

// ---------------------------------------------------------------- deal pipeline
export const ACTIVE_STAGES = ['Intake', 'Qualified', 'Submitted', 'Escrow', 'Financed'] as const
export const CLOSED_STAGES = ['Disqualified', 'Lost'] as const
export const NPL_ELIGIBILITY = 'NPL Eligibility' as const
export type Stage = (typeof ACTIVE_STAGES)[number] | (typeof CLOSED_STAGES)[number] | typeof NPL_ELIGIBILITY
export const IDLE_STAGES: Stage[] = ['Qualified', 'Submitted']

export const STAGE_HEX: Record<string, string> = {
  Intake: 'var(--stage-intake)',
  Qualified: 'var(--stage-qualified)',
  Submitted: 'var(--stage-submitted)',
  Escrow: 'var(--stage-escrow)',
  Financed: 'var(--stage-financed)',
}
export const CLOSED_HEX = '#f87171'

export const ASSET_CLASSES = ['Multifamily', 'Office', 'Retail', 'Industrial', 'Hospitality', 'Land', 'Mixed-Use', 'Self-Storage', 'Single-Family / SFR', 'Other'] as const
export const LOAN_TYPES = ['Acquisition', 'Bridge', 'Construction', 'Refinance'] as const
export const EXIT_STRATEGIES = ['Refinance', 'Sale / Disposition', 'Permanent Takeout', 'Payoff at Maturity', 'Other'] as const
export const DEAL_SOURCES = ['Affiliate', 'Website', 'Meta Lead Ads', 'Direct', 'Repeat client'] as const

export const DEAL_TABS = ['overview', 'dataroom', 'underwriting', 'softquote', 'termsheet', 'memo', 'checklist', 'capital'] as const
export type DealTab = (typeof DEAL_TABS)[number]
export const DEAL_TAB_LABELS: Record<DealTab, string> = {
  overview: 'Overview',
  dataroom: 'Data Room',
  underwriting: 'Valuation & Underwriting',
  softquote: 'Soft Quote',
  termsheet: 'Term Sheet',
  memo: 'Deal Memo',
  checklist: 'Escrow Checklist',
  capital: 'Capital Stack',
}

export interface Deal {
  id: string
  borrower: string // borrowing entity
  contact_name: string
  contact_email: string
  contact_phone: string
  property: string // street address
  city: string
  state: string
  lat: number | null
  lng: number | null
  asset_class: string
  loan_type: string
  loan_amount: number
  purchase_price: number | null
  value: number // as-is value
  rate: number // note rate, percent
  term_months: number
  points: number // origination, percent
  exit_strategy: string
  stage: Stage
  prior_stage: Stage | null
  lost_reason: string | null
  idle: boolean
  idle_since?: string | null
  // The live portal's emerald highlight bar: a deal flagged as important
  important: boolean
  assigned_to: string
  source: string
  affiliate_id: string | null
  client_id: string | null
  created_at: string
  stage_changed_at: string
  expected_close: string | null
  summary: string
  highlights: string[]
  // Partners who see this deal in their opportunity stream
  shared_with: string[]
  // The full capital stack for the deal: every source and every use. Carried over from an affiliate's submission.
  sources_uses?: SUItem[]
}

export const DOC_CATEGORIES = ['Borrower Information', 'Property Financials', 'BOV & Appraisals', 'Leases', 'Pictures & Aerials', 'Purchase Agreements', 'Title Documents', 'Environmental', 'Mortgage Documents', 'Internal Docs'] as const
export interface DealDoc { id: string; deal_id: string; name: string; category: string; size: string; by: string; at: string; from_package?: boolean }
export interface Comment { id: string; deal_id: string; author: string; body: string; at: string }
export interface StageChange { id: string; deal_id: string; from: Stage | null; to: Stage; by: string; at: string }
export interface Task { id: string; title: string; deal_id: string | null; assignee: string | null; due: string | null; status: 'Open' | 'Done'; created_at: string }
// ---------------------------------------------------------------- calendar
// Anything with a date someone owns: a deliverable on a deal or lead ("Soft Quote needed by..."), a follow-up with a
// prospect, partner or client, a call block, a meeting or site visit. Several people can share one event, and it shows on
// each of their calendars. Dates the portal already knows (task due dates, closings, payments, draws, maturities,
// distributions, outreach blocks) are added to the calendar automatically and are not stored here.
export const EVENT_KINDS = ['Deliverable', 'Follow-up', 'Call block', 'Meeting', 'Site visit', 'Deadline'] as const
export type EventKind = (typeof EVENT_KINDS)[number]
export const DELIVERABLES = ['Soft Quote', 'Term Sheet', 'Soft Quote / Term Sheet', 'LOI', 'Underwriting memo', 'Credit approval', 'Appraisal order', 'Closing docs'] as const
export interface CalEvent {
  id: string
  kind: EventKind
  title: string
  deliverable: string | null // for kind Deliverable: what has to be delivered
  date: string // YYYY-MM-DD: the day it happens, or the day it is due
  time: string | null // HH:MM; null for all-day items and deadlines
  mins: number | null
  assignees: string[]
  deal_id: string | null
  inbox_id: string | null
  prospect_id: string | null
  partner_id: string | null
  client_id: string | null
  note: string
  done: boolean
  created_by: string
  created_at: string
}
// How close a deadline is, which drives the card's heat: cool (a week or more), warm, hot (within 2 days), due today or late
export type Heat = 'cool' | 'warm' | 'hot' | 'due' | 'late'
export function heatOf(date: string): Heat {
  const d = daysUntil(date)
  return d < 0 ? 'late' : d === 0 ? 'due' : d <= 2 ? 'hot' : d <= 6 ? 'warm' : 'cool'
}

export interface Alert { id: string; message: string; deal_id: string | null; by: string; at: string; read: boolean }

// ---------------------------------------------------------------- NPL (note) pipeline
export const NPL_STAGES = ['Intake', 'Underwriting', 'Escrow', 'Closed'] as const
export type NplStage = (typeof NPL_STAGES)[number]
export const NPL_LOAN_STATUSES = ['Non-Performing', 'Sub-Performing', 'Re-Performing', 'Performing'] as const
export const NPL_LIENS = ['1st Lien', '2nd Lien', 'Junior Lien'] as const
export interface NplDeal {
  id: string; property: string; city: string; state: string; lat: number | null; lng: number | null; asset_class: string
  seller: string; upb: number; bid: number | null; value: number; loan_status: string; lien: string; foreclosure: string
  stage: NplStage; assigned_to: string; created_at: string; notes: string
}

// ---------------------------------------------------------------- leads inbox
export const INBOX_SOURCES = ['Website', 'Meta Lead Ads', 'Affiliate', 'Manual'] as const
export const INBOX_STATUSES = ['New', 'Contacted', 'Reviewed', 'Converted', 'Spam'] as const
export interface InboxLead {
  id: string; name: string; company: string; email: string; phone: string; source: string; affiliate_id: string | null
  loan_amount: number; asset_class: string; loan_type: string; city: string; state: string; message: string
  status: (typeof INBOX_STATUSES)[number]; assignee: string | null; at: string
  // Set when the lead came in as a full package from an affiliate's portal, and once it has been converted to a deal
  submission_id?: string | null
  deal_id?: string | null
}

// ---------------------------------------------------------------- sources & uses
export const SOURCE_LINES = ['1Oak senior loan', 'Sponsor cash equity', 'Seller financing', 'Mezzanine / preferred equity', 'Existing equity in the property', 'Other source'] as const
export const USE_LINES = ['Purchase price', 'Existing debt payoff', 'Closing costs', 'Renovation / CapEx', 'Construction hard costs', 'Construction soft costs', 'Interest reserve', 'Broker / origination fees', 'Legal & title', 'Other use'] as const
export interface SUItem { id: string; side: 'source' | 'use'; label: string; amount: number; note: string }
export const suTotals = (rows: SUItem[]) => {
  const sources = rows.filter((r) => r.side === 'source').reduce((a, r) => a + (r.amount || 0), 0)
  const uses = rows.filter((r) => r.side === 'use').reduce((a, r) => a + (r.amount || 0), 0)
  return { sources, uses, gap: sources - uses, balanced: sources > 0 && Math.abs(sources - uses) < 1 }
}

// ---------------------------------------------------------------- affiliate deal submissions
// What a lender needs for a desktop underwriting. Each item maps to the deal's Data Room category, so the files move
// into the Data Room when the lead becomes a deal. Nothing is required, but an empty item must carry an explanation.
export interface SubmissionDocDef { key: string; label: string; hint: string; category: string; core: boolean; when?: string }
export const SUBMISSION_DOCS: SubmissionDocDef[] = [
  { key: 'rent_roll', label: 'Current rent roll', hint: 'Unit or suite, tenant, rent, lease start and end, deposits', category: 'Property Financials', core: true },
  { key: 't12', label: 'Trailing 12-month operating statement (T-12)', hint: 'Month-by-month income and expenses for the last 12 months', category: 'Property Financials', core: true },
  { key: 'tax_bill', label: 'Property tax bill', hint: 'Most recent bill and assessed value', category: 'Property Financials', core: true },
  { key: 'insurance', label: 'Insurance declarations page', hint: 'Current policy, coverage and premium', category: 'Property Financials', core: false },
  { key: 'pfs', label: 'Borrower personal financial statement (PFS)', hint: 'For each guarantor: assets, liabilities, liquidity', category: 'Borrower Information', core: true },
  { key: 'reo', label: 'Schedule of real estate owned / track record', hint: 'Properties owned or sold, with debt and performance', category: 'Borrower Information', core: true },
  { key: 'entity', label: 'Entity documents', hint: 'Articles, operating agreement, org chart of the borrowing entity', category: 'Borrower Information', core: false },
  { key: 'psa', label: 'Purchase and sale agreement', hint: 'Executed contract with amendments', category: 'Purchase Agreements', core: false, when: 'Acquisitions' },
  { key: 'payoff', label: 'Existing debt statement or payoff letter', hint: 'Current lender, balance, rate and maturity', category: 'Mortgage Documents', core: false, when: 'Refinances and bridge loans' },
  { key: 'budget', label: 'Construction or renovation budget', hint: 'Line-item budget, schedule and contractor', category: 'Property Financials', core: false, when: 'Construction and value-add' },
  { key: 'valuation', label: 'Appraisal or broker opinion of value', hint: 'Most recent third-party value', category: 'BOV & Appraisals', core: false },
  { key: 'photos', label: 'Photos and aerials', hint: 'Exterior, interior and site', category: 'Pictures & Aerials', core: false },
]
export const MISSING_REASONS = ['Not applicable to this deal', 'Requested from the borrower, not yet received', 'Will provide after a term sheet', 'Borrower declined to share at this stage', 'Other'] as const
export interface SubmissionFile { name: string; size: string; at: string }
export interface SubmissionDoc { key: string; files: SubmissionFile[]; missing_reason: string | null; missing_note: string }
export interface Submission {
  id: string; ref: string; affiliate_id: string; submitted_by: string; at: string
  borrower: { entity: string; sponsors: string; contact: string; email: string; phone: string; experience: string; net_worth: number; liquidity: number; credit: string }
  property: { address: string; city: string; state: string; asset_class: string; units: number; sf: number; year_built: number | null; occupancy: number | null; noi: number }
  request: { loan_type: string; loan_amount: number; term_months: number; close_by: string; purchase_price: number; as_is_value: number; stabilized_value: number; exit_strategy: string }
  narrative: string
  sources_uses: SUItem[]
  docs: SubmissionDoc[]
  inbox_id: string
}
export const docComplete = (d: SubmissionDoc) => d.files.length > 0 || (!!d.missing_reason && (d.missing_reason !== 'Other' || d.missing_note.trim().length > 0))
export const packageStats = (sub: Submission) => {
  const provided = sub.docs.filter((d) => d.files.length > 0).length
  const core = SUBMISSION_DOCS.filter((d) => d.core)
  const coreProvided = core.filter((c) => sub.docs.find((d) => d.key === c.key)?.files.length).length
  return { provided, total: SUBMISSION_DOCS.length, coreProvided, coreTotal: core.length, explained: sub.docs.filter((d) => !d.files.length && d.missing_reason).length, su: suTotals(sub.sources_uses) }
}

// ---------------------------------------------------------------- affiliates (the old "Partners" tab, reinvented)
export const AFFILIATE_TYPES = ['CRE Broker', 'CLO Broker', 'Lending Institution'] as const
export type AffiliateType = (typeof AFFILIATE_TYPES)[number]
export interface Affiliate {
  id: string; type: AffiliateType; company: string; contact: string; title: string; email: string; phone: string; city: string; state: string
  agreement: 'Signed' | 'Sent' | 'None'; fee: string; priority: boolean; since: string; owner: string; notes: string; last_touch: string | null
}

// ---------------------------------------------------------------- partners (capital sources converted from Prospecting)
export const PARTNER_TYPES = ['Family office', 'Private investor', 'Syndicate', 'Private money lender', 'Debt fund'] as const
export const PARTNER_STATUSES = ['Active', 'Onboarding', 'Paused'] as const
export interface Partner {
  id: string; name: string; type: string; status: (typeof PARTNER_STATUSES)[number]
  contact: string; email: string; phone: string; city: string; state: string
  commitment: number // total capital the partner has committed to place with 1Oak
  min_ticket: number; max_ticket: number; target_yield: number // percent
  assets: string[]; markets: string[]
  lead: string; since: string; prospect_id: string | null
  // How 1Oak pays this partner
  payout: { method: 'ACH' | 'Wire'; bank: string; account: string; routing: string; verified: boolean }
  // 1Oak's fees on this partner's capital
  processing_fee_pct: number // one time, on each funding
  servicing_spread: number // percent per year kept by 1Oak between note rate and partner rate
  notes: string
}
export const PARTICIPATION_STATUSES = ['Indicated', 'Committed', 'Funded', 'Repaid', 'Declined'] as const
export type ParticipationStatus = (typeof PARTICIPATION_STATUSES)[number]
// One partner's piece of one deal
export interface Participation {
  id: string; deal_id: string; partner_id: string; amount: number; status: ParticipationStatus
  partner_rate: number // the coupon paid through to the partner, percent
  funded_on: string | null; at: string; note: string
}

// ---------------------------------------------------------------- clients (borrowers / deal submitters) and loan administration
export const CLIENT_KINDS = ['Borrower', 'Sponsor', 'Repeat borrower'] as const
export interface Client {
  id: string; name: string; kind: string; contact: string; email: string; phone: string; city: string; state: string; since: string; owner: string; notes: string
}
export const LOAN_STATUSES = ['Escrow', 'Funded', 'Extended', 'Paid off'] as const
export type LoanStatus = (typeof LOAN_STATUSES)[number]
export const DRAW_STATUSES = ['Scheduled', 'Requested', 'Inspection', 'Approved', 'Funded'] as const
export type DrawStatus = (typeof DRAW_STATUSES)[number]
export interface Draw { id: string; n: number; line: string; amount: number; status: DrawStatus; target: string; funded_on: string | null; note: string }
export type PaymentStatus = 'Paid' | 'Due' | 'Late' | 'Upcoming'
export interface Payment { id: string; due: string; interest: number; principal: number; status: PaymentStatus; paid_on: string | null }
export interface EscrowItem { key: string; label: string; group: string; done: boolean; party: 'Borrower' | '1Oak' | 'Title' }
export interface Loan {
  id: string; deal_id: string; client_id: string; loan_no: string; status: LoanStatus
  principal: number; rate: number; term_months: number; points: number; default_rate: number
  close_date: string; first_payment: string; maturity: string
  extension: { options: number; months: number; fee_pct: number; used: number }
  interest_reserve: number; holdback: number
  borrower_bank: { bank: string; account: string; routing: string; autopay: boolean; verified: boolean }
  title: { company: string; officer: string; phone: string; file_no: string; wire_verified: boolean }
  draws: Draw[]; payments: Payment[]; escrow: EscrowItem[]
}

export const ESCROW_TEMPLATE: Omit<EscrowItem, 'done'>[] = [
  { key: 'ts', label: 'Signed term sheet and deposit', group: 'Commitment', party: 'Borrower' },
  { key: 'app', label: 'Loan application and PFS', group: 'Commitment', party: 'Borrower' },
  { key: 'entity', label: 'Entity documents (articles, operating agreement, EIN)', group: 'Borrower', party: 'Borrower' },
  { key: 'bg', label: 'Background and credit on guarantors', group: 'Borrower', party: '1Oak' },
  { key: 'appraisal', label: 'Appraisal ordered and received', group: 'Property', party: '1Oak' },
  { key: 'pca', label: 'Property condition / environmental', group: 'Property', party: '1Oak' },
  { key: 'title', label: 'Preliminary title report reviewed', group: 'Title & Escrow', party: 'Title' },
  { key: 'survey', label: 'Survey and zoning letter', group: 'Title & Escrow', party: 'Borrower' },
  { key: 'insurance', label: 'Evidence of insurance, 1Oak as mortgagee', group: 'Title & Escrow', party: 'Borrower' },
  { key: 'wire', label: 'Wire instructions verified by phone', group: 'Funding', party: 'Title' },
  { key: 'docs', label: 'Loan documents signed', group: 'Funding', party: 'Borrower' },
  { key: 'capital', label: 'Capital stack fully committed', group: 'Funding', party: '1Oak' },
]

// Partner ledger: what the partner sees as their accounting snapshot
export type LedgerKind = 'Funding' | 'Interest distribution' | 'Principal return' | 'Processing fee'
export interface LedgerEntry { id: string; partner_id: string; deal_id: string | null; date: string; kind: LedgerKind; amount: number; status: 'Paid' | 'Scheduled' | 'Due'; memo: string }

// ---------------------------------------------------------------- formatting
export function fmtUsd(n: number): string {
  const a = Math.abs(n)
  const s = a >= 1e9 ? `$${(a / 1e9).toFixed(2)}B` : a >= 1e6 ? `$${(a / 1e6).toFixed(a >= 1e7 ? 1 : 2)}M` : a >= 1e3 ? `$${Math.round(a / 1e3)}K` : `$${Math.round(a)}`
  return n < 0 ? `-${s}` : s
}
export const fmtFull = (n: number) => (n < 0 ? '-' : '') + '$' + Math.round(Math.abs(n)).toLocaleString('en-US')
export const fmtPct = (n: number, d = 2) => `${n.toFixed(d)}%`
export const fmtDate = (iso: string) => new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
export const fmtShort = (iso: string) => new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
export function timeAgo(iso: string): string {
  const s = (Date.now() - new Date(iso).getTime()) / 1000
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`
  const d = Math.floor(s / 86400)
  return d < 30 ? `${d}d ago` : fmtShort(iso)
}
export function daysUntil(iso: string): number {
  const t = new Date(); t.setHours(12, 0, 0, 0)
  return Math.round((new Date(`${iso.slice(0, 10)}T12:00:00`).getTime() - t.getTime()) / 86400000)
}
export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('')
export const today = () => isoDay(0)
export function isoDay(offset: number): string {
  const d = new Date(); d.setDate(d.getDate() + offset)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export function addMonths(iso: string, n: number): string {
  const d = new Date(`${iso}T12:00:00`); d.setMonth(d.getMonth() + n)
  return d.toISOString().slice(0, 10)
}
export const ltv = (d: Pick<Deal, 'loan_amount' | 'value'>) => (d.value ? (d.loan_amount / d.value) * 100 : 0)
export const mask = (acct: string) => `•••• ${acct.slice(-4)}`
