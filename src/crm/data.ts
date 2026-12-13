// Prospecting (the CRM), ported from the REcap+ team admin. For 1Oak the prospects are capital sources: family offices,
// private investors, syndicates, lenders and funds that could participate in, or solely fund, loans the 1Oak preferred
// fund does not take. A prospect that is won converts into a Partner.
import { ASSOCIATES } from '@/data/model'

export const STAFF_NAMES: readonly string[] = ASSOCIATES
// The types a prospect becomes once converted: the Partner types
export const CLIENT_TYPES = ['Family office', 'Private investor', 'Syndicate', 'Private money lender', 'Debt fund'] as const
export const shortDate = (iso: string) => new Date(`${iso}T00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

// ---------------------------------------------------------------- prospecting (1Oak's capital-raising pipeline)
export const PROSPECT_STATUSES = ['New', 'Contacted', 'Meeting booked', 'Proposal sent', 'Won', 'Not a fit'] as const
export type ProspectStatus = (typeof PROSPECT_STATUSES)[number]
export const FITS = ['High', 'Medium', 'Low'] as const
export type Fit = (typeof FITS)[number]
export const ASSET_TAGS = ['Multifamily', 'SFR', 'Land', 'Industrial', 'Retail', 'Office', 'Hospitality', 'Self storage', 'Mixed-use', 'Construction', 'Bridge debt', 'Real estate loans', 'Notes / NPL'] as const
// Prospect types: the Partner types, plus other private capital 1Oak raises from
export const PROSPECT_TYPES = [...CLIENT_TYPES, 'RIA / wealth manager', 'Insurance / pension', 'Credit union / community bank', 'Real estate operator'] as const

// CRM: every reachout to a prospect is logged as a touch
export const TOUCH_KINDS = ['Emailed', 'Website reachout', 'Call', 'LinkedIn reachout'] as const
export type TouchKind = (typeof TOUCH_KINDS)[number]
export const TOUCH_OUTCOMES = ['No answer', 'Left message', 'Replied', 'Meeting booked', 'Not interested'] as const
export type TouchOutcome = (typeof TOUCH_OUTCOMES)[number]
// `at` is an ISO timestamp; `blockId` is set when the touch was logged while working an outreach block
export type Touch = { id: string; kind: TouchKind; outcome: TouchOutcome | ''; note: string; by: string; at: string; blockId: string | null }

// A note a team member leaves on a prospect, outside of any reachout
export type ProspectComment = { id: string; text: string; by: string; at: string }

// Banks: prospects pulled out of the regular list. Disqualifying sets the status to "Not a fit" with a reason.
export const PROSPECT_FLAGS = ['Interested', 'Priority'] as const
export type ProspectFlag = (typeof PROSPECT_FLAGS)[number]
export const DQ_REASONS = ['Only invests in equity', 'Ticket size too small', 'Too institutional', 'Not deploying right now', 'Outside our markets', 'No way to reach a decision maker', 'Not interested', 'Duplicate', 'Other'] as const

// `name` is the contact's name, or the company when no contact is known. `market` holds the two-letter state.
// `type` is one of CLIENT_TYPES (or blank). `at` is the date the prospect was added.
export type Prospect = {
  id: string; name: string; company: string; email: string; phone: string; website: string; linkedin: string
  market: string; type: string; fit: Fit; assets: string[]; note: string; source: string
  status: ProspectStatus; assignee: string | null; at: string; touches: Touch[]; lastTouchAt: string | null
  flag: ProspectFlag | null; dqReason: string; comments: ProspectComment[]
  // Which upload created the prospect, so a whole upload can be removed together ('' for prospects added before this existed)
  importId: string; importFile: string
  // Set by the weekly hiring-signals job when this company is advertising an acquisitions / origination role
  hiring: ProspectHiring | null
}
export type ProspectHiring = { title: string; company: string; city: string; state: string; url: string; postedAt: string; signalId: string }
// What an import provides; the rest starts empty
export type ProspectInput = Omit<Prospect, 'id' | 'at' | 'touches' | 'lastTouchAt' | 'flag' | 'dqReason' | 'comments' | 'importId' | 'importFile' | 'hiring'>
export type ProspectPatch = Partial<Omit<Prospect, 'id' | 'touches' | 'comments' | 'importId' | 'importFile' | 'hiring'>>

// An outreach block: a list of prospects one person works through in a scheduled slot. It shows on the weekly calendar.
export type OutreachBlock = {
  id: string; title: string; channel: TouchKind | 'Mixed'; assignee: string; date: string; start: string; mins: number
  prospectIds: string[]; done: string[]; createdBy: string; createdAt: string
}

// ---------------------------------------------------------------- website inquiries (the "invest with 1Oak" form)
export const INQUIRY_STATUSES = ['New', 'Added', 'Archived'] as const
export type InquiryStatus = (typeof INQUIRY_STATUSES)[number]
// `seenBy` lists the team members who have seen it, which drives each person's notifications
export type Inquiry = { id: string; firstName: string; firm: string; email: string; phone: string; markets: string; source: string; at: string; status: InquiryStatus; seenBy: string[]; prospectId: string | null }

// ---------------------------------------------------------------- hiring signals (weekly job: jobs/hiring-signals)
// A company advertising an acquisitions / origination role. matchedProspectId is set when it's already a prospect.
// 'Screened' = found but filtered out, kept for review with screenReason
export const SIGNAL_STATUSES = ['New', 'Added', 'Dismissed', 'Screened'] as const
export type SignalStatus = (typeof SIGNAL_STATUSES)[number]
export type HiringSignal = {
  id: string; company: string; title: string; website: string; city: string; state: string; remote: boolean; url: string; publisher: string
  postedAt: string; type: string; snippet: string; matchedProspectId: string | null; status: SignalStatus; seenBy: string[]; firstSeen: string; prospectId: string | null
  screenReason: string
}
export type SignalRun = { lastRun: string; returned: number; kept: number; created: number; matched: number; screened?: number }

// ---------------------------------------------------------------- Form D filings (weekly job: jobs/form-d)
// A real estate sponsor, fund or lender that just told the SEC it is raising private money. `offering` is null when
// the filing says "Indefinite". `people` are the executives and promoters named on the filing, individuals first.
export type FormDFiling = {
  id: string; company: string; city: string; state: string; phone: string; people: { name: string; role: string }[]
  industry: string; fundType: string; entityType: string; yearInc: string
  offering: number | null; sold: number; minInvestment: number; investors: number; firstSale: string; exemptions: string[]
  filedAt: string; type: string; url: string; screenReason: string
  matchedProspectId: string | null; status: SignalStatus; firstSeen: string; prospectId: string | null
}
