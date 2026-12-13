export const ACTIVE_STAGES = ["Intake", "Qualified", "Submitted", "Escrow", "Financed"] as const;
export const CLOSED_STAGES = ["Disqualified", "Lost"] as const;

// A deal we have identified as a possible note takedown (NPL). It leaves the pipeline board and sits in the "Tracked"
// column of the NPL pipeline, but stays a normal deal record with its Valuation & Underwriting until it is converted.
export const NPL_ELIGIBILITY_STAGE = "NPL Eligibility" as const;

// The columns where a deal can be marked idle (gone quiet on us) and shown separately from the active ones.
export const IDLE_STAGES = ["Qualified", "Submitted"] as const;
export const ALL_STAGES = [...ACTIVE_STAGES, ...CLOSED_STAGES, NPL_ELIGIBILITY_STAGE] as const;
export type Stage = (typeof ALL_STAGES)[number];

export const ASSET_CLASSES = [
  "Multifamily",
  "Office",
  "Retail",
  "Industrial",
  "Hospitality",
  "Land",
  "Mixed-Use",
  "Self-Storage",
  "Single-Family / SFR",
  "Other",
] as const;

export const LOAN_TYPES = ["Acquisition", "Bridge", "Construction", "Refinance"] as const;

export const USE_OF_PROCEEDS_CATEGORIES = [
  "Lien Pay-Off",
  "Renovation",
  "Construction",
  "Interest Reserve",
  "Legal Fees",
  "Remediation",
  "Broker Fees",
  "Other",
] as const;

export const EXIT_STRATEGIES = [
  "Refinance",
  "Sale / Disposition",
  "Permanent Takeout",
  "Payoff at Maturity",
  "Other",
] as const;

export interface UseOfProceedsItem {
  category: string;
  amount: number;
}

export const EXECUTIVES = ["Eric Thomas", "Griffin Hillier", "Richie Guerra"] as const;

export const APP_USERS = [
  "Charlie Thomas",
  "Jeff Thomas",
  "Devin Hunter",
  "Eric Thomas",
  "Griffin Hillier",
  "Richie Guerra",
  "Ed Bond",
] as const;

export const DEAL_EMAIL_RECIPIENTS = [
  "Jeff Thomas",
  "Charlie Thomas",
  "Devin Hunter",
  "Griffin Hillier",
  "Richie Guerra",
] as const;

export const PRESET_TASKS = [
  "Broker BOV",
  "Rent Comps",
  "Sale Comps",
  "Request Call",
  "Term Sheet",
] as const;

export const INBOX_PRESET_TASKS = ["Contact", "Request Deal Info", "Review Deal Info"] as const;

export const TASK_STATUSES = ["Open", "Done"] as const;

export const DOCUMENT_CATEGORIES = [
  "Borrower Information",
  "Property Financials",
  "BOV & Appraisals",
  "Leases",
  "Pictures & Aerials",
  "Permits & Plans",
  "Purchase Agreements",
  "Title Documents",
  "Environmental",
  "Mortgage Documents",
  "Tax Documents",
  "Property Information & Reports",
  "Construction & GC Bids",
  "Internal Docs",
  "Miscellaneous",
] as const;

// A further property on the same deal. The main address stays on the lead's own property_address / city / state.
export interface PropertyAddress {
  id: string;
  address: string;
  city: string;
  state: string;
  // Where the property sits on the map. Optional: an address with no pin is simply not plotted.
  lat?: number;
  lon?: number;
  // The address text an automatic lookup found this pin for, so a later edit to the address can be noticed.
  geoFor?: string;
  year_built?: number;
  year_renovated?: number;
}

export interface Lead {
  id: string;
  borrower_name: string;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  property_address: string | null;
  city: string | null;
  state: string | null;
  // Optional because deals saved before this existed don't carry it; read it as an empty list.
  additional_addresses?: PropertyAddress[];
  asset_class: string;
  loan_type: string;
  loan_amount: number;
  purchase_price: number | null;
  equity_contribution: number | null;
  last_sale_date: string | null;
  last_sale_price: number | null;
  // Year the main property was built and last renovated. Each additional address carries its own.
  year_built?: number | null;
  year_renovated?: number | null;
  interest_rate: number | null;
  term_months: number | null;
  exit_strategy: string | null;
  sponsor_names: string[];
  use_of_proceeds: UseOfProceedsItem[];
  latitude: number | null;
  longitude: number | null;
  exec_summary_filename: string | null;
  exec_summary_overview: string | null;
  exec_summary_highlights: string[];
  exec_summary_uploaded_at: string | null;
  stage: Stage;
  prior_stage: Stage | null;
  lost_reason: string | null;
  // Set once a tracked (NPL Eligibility) deal has been converted: the note record it became.
  npl_deal_id?: string | null;
  npl_converted_at?: string | null;
  source: string | null;
  assigned_to: string | null;
  expected_close_date: string | null;
  notes: string | null;
  sort_order: number | null;
  important: boolean;
  // A Qualified or Submitted deal that has gone quiet on us; optional because deals saved before this existed do not carry it.
  idle?: boolean;
  idle_since?: string | null;
  created_at: string;
  updated_at: string;
  stage_changed_at: string;
}

export interface Comment {
  id: string;
  lead_id: string;
  author: string;
  body: string;
  created_at: string;
}

export interface ChatMessage {
  id: string;
  lead_id: string;
  author: string;
  body: string;
  created_at: string;
}

export interface Task {
  id: string;
  lead_id: string;
  title: string;
  assignee: string | null;
  status: string;
  created_at: string;
  completed_at: string | null;
}

export type TaskSourceType = "deal" | "lead_inbox" | "npl";

export interface DashboardTask {
  id: string;
  title: string;
  assignee: string | null;
  status: string;
  created_at: string;
  completed_at: string | null;
  source_type: TaskSourceType;
  source_id: string;
  label: string;
  sublabel: string | null;
}

export interface Alert {
  id: string;
  lead_id: string;
  borrower_name: string;
  recipient: string;
  source_type: "comment" | "chat" | "task" | "document" | "manual";
  source_id: string | null;
  section: DealTab | null;
  message: string;
  created_by: string | null;
  created_at: string;
  read_at: string | null;
}

export interface MeetingComment {
  id: string;
  author: string;
  body: string;
  created_at: string;
}

// The three sections of a meeting's agenda. Items saved before sections existed have section null (shown as unsorted).
export const MEETING_SECTIONS = [
  { id: "live", label: "Live Business", hint: "Deals in motion" },
  { id: "no_update", label: "No Update Business", hint: "Nothing new to report" },
  { id: "new", label: "New Business", hint: "New to the team" },
] as const;
export type MeetingSection = (typeof MEETING_SECTIONS)[number]["id"];

export interface MeetingItem {
  id: string;
  meeting_date: string;
  lead_id: string | null;
  // A note-takedown (NPL) loan, when the line is one. At most one of lead_id / npl_id is set.
  npl_id: string | null;
  section: MeetingSection | null;
  // Position within its section (set by dragging); null until a card has been placed.
  sort_order: number | null;
  title: string;
  note: string;
  discussed: boolean;
  comments: MeetingComment[];
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ChangeRequest {
  id: string;
  message: string;
  created_by: string;
  created_at: string;
}

export const DEAL_TABS = ["overview", "dataroom", "underwriting", "softquote", "termsheet", "checklist"] as const;
export type DealTab = (typeof DEAL_TABS)[number];

export const DEAL_TAB_LABELS: Record<DealTab, string> = {
  overview: "Overview",
  dataroom: "Data Room",
  underwriting: "Valuation & Underwriting",
  softquote: "Soft Quote",
  termsheet: "Term Sheet",
  checklist: "Escrow Checklist",
};

export interface LeadDocument {
  id: string;
  lead_id: string;
  category: string;
  original_name: string;
  stored_name: string;
  size: number;
  uploaded_by: string | null;
  created_at: string;
}

export interface StageMetric {
  stage: string;
  count: number;
  totalAmount: number;
}

export interface AssetClassMetric {
  assetClass: string;
  count: number;
  totalAmount: number;
}

export interface Metrics {
  activePipelineAmount: number;
  activeDealCount: number;
  avgDealSize: number;
  financedCount: number;
  financedAmount: number;
  disqualifiedCount: number;
  lostCount: number;
  closedOutCount: number;
  winRate: number | null;
  byStage: StageMetric[];
  byAssetClass: AssetClassMetric[];
}

export type NewLeadInput = {
  borrower_name: string;
  contact_name?: string | null;
  contact_email?: string | null;
  contact_phone?: string | null;
  property_address?: string | null;
  city?: string | null;
  state?: string | null;
  additional_addresses?: PropertyAddress[];
  asset_class: string;
  loan_type: string;
  loan_amount: number;
  purchase_price?: number | null;
  equity_contribution?: number | null;
  last_sale_date?: string | null;
  last_sale_price?: number | null;
  year_built?: number | null;
  year_renovated?: number | null;
  interest_rate?: number | null;
  term_months?: number | null;
  exit_strategy?: string | null;
  sponsor_names?: string[];
  use_of_proceeds?: UseOfProceedsItem[];
  latitude?: number | null;
  longitude?: number | null;
  source?: string | null;
  assigned_to?: string | null;
  expected_close_date?: string | null;
  notes?: string | null;
};

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export type MapShape =
  | { id: string; kind: "polygon"; points: LatLngPoint[] }
  | { id: string; kind: "polyline"; points: LatLngPoint[] }
  | { id: string; kind: "circle"; center: LatLngPoint; radius: number };

export interface ChecklistItemState {
  received?: boolean;
  na?: boolean;
  docIds?: string[];
  received_by?: string | null;
  received_at?: string | null;
  // Set when the borrower submits a file for this item through their loan tracker.
  borrower_submitted_at?: string | null;
  borrower_submitted_by?: string | null;
  // Waived by the lender instead of completed; the borrower's tracker shows it as waived.
  waived?: boolean;
  waived_by?: string | null;
  waived_at?: string | null;
}

export type ChecklistPatch = { received?: boolean; na?: boolean; waived?: boolean; docIds?: string[] };

export const PARTNER_TYPES = ["CRE", "CLO", "Lender", "Other"] as const;

export const LEAD_INBOX_SOURCES = ["Website", "Meta Lead Ads", "Manual"] as const;
export const LEAD_INBOX_STATUSES = ["New", "Contacted", "Reviewed", "Converted", "Spam"] as const;

export interface LeadInboxItem {
  id: string;
  source: string;
  source_detail: string | null;
  status: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  company: string | null;
  message: string | null;
  property_address: string | null;
  city: string | null;
  state: string | null;
  raw_payload: Record<string, unknown>;
  converted_lead_id: string | null;
  priority: boolean;
  assigned_to: string | null;
  created_at: string;
  updated_at: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
}

export type NewLeadInboxInput = {
  source?: string;
  source_detail?: string | null;
  full_name: string;
  email?: string | null;
  phone?: string | null;
  company?: string | null;
  message?: string | null;
  property_address?: string | null;
  city?: string | null;
  state?: string | null;
};

export type LeadInboxPatch = Partial<{
  status: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  company: string | null;
  message: string | null;
  property_address: string | null;
  city: string | null;
  state: string | null;
  priority: boolean;
  assigned_to: string | null;
}>;

export interface Partner {
  id: string;
  contact_name: string;
  preferred_name: string;
  company: string;
  type: string;
  email: string;
  phone: string;
  market: string;
  specialty: string;
  notes: string;
  priority: boolean;
  deal_ids: string[];
  created_at: string;
  updated_at: string;
}

export type PartnerFields = Omit<Partner, "id" | "priority" | "deal_ids" | "created_at" | "updated_at">;

// ---- Non-performing loan (note takedown) pipeline ----------------------------------------------------
export const NPL_STAGES = ["Intake", "Underwriting", "Escrow", "Closed"] as const;
export type NplStage = (typeof NPL_STAGES)[number];

export const NPL_LOAN_STATUSES = ["Non-Performing", "Sub-Performing", "Re-Performing", "Performing"] as const;
export const NPL_LIEN_POSITIONS = ["1st Lien", "2nd Lien", "Junior Lien"] as const;
export const NPL_FORECLOSURE_STATUSES = [
  "Not Started",
  "Notice of Default",
  "Foreclosure Filed",
  "Judgment Entered",
  "Sale Scheduled",
  "Bankruptcy",
  "REO",
] as const;
export const NPL_EXIT_STRATEGIES = [
  "Foreclosure / REO Resale",
  "Deed-in-Lieu",
  "Discounted Payoff (DPO)",
  "Loan Modification / Re-Perform",
  "Note Sale",
  "Borrower Refinance",
  "Hold & Rehab",
] as const;

export const NPL_DOCUMENT_CATEGORIES = [
  "Seller & Offering",
  "Note & Allonges",
  "Mortgage / Deed of Trust",
  "Assignments",
  "Loan History & Payoff",
  "Servicing File",
  "BPO & Appraisals",
  "Title & Liens",
  "Borrower & Guarantor",
  "Foreclosure & Legal",
  "Environmental & Property",
  "Internal Docs",
  "Miscellaneous",
] as const;

export interface NplDeal {
  id: string;
  // The pipeline deal this note was converted from (see NPL Eligibility), when it came from one.
  converted_from_lead_id?: string | null;
  borrower_name: string;
  property_address: string | null;
  city: string | null;
  state: string | null;
  asset_class: string;
  lender_partner_id: string | null;
  lender_name: string | null;
  loan_number: string | null;
  upb: number;
  total_claim: number | null;
  asking_price: number | null;
  bid_price: number | null;
  note_rate: number | null;
  loan_status: string;
  default_date: string | null;
  lien_position: string;
  maturity_date: string | null;
  foreclosure_status: string;
  collateral_value: number | null;
  exit_strategy: string | null;
  source: string | null;
  assigned_to: string | null;
  expected_close_date: string | null;
  notes: string | null;
  stage: NplStage;
  sort_order: number | null;
  important: boolean;
  created_at: string;
  updated_at: string;
  stage_changed_at: string;
}

export type NewNplInput = {
  borrower_name: string;
  property_address?: string | null;
  city?: string | null;
  state?: string | null;
  asset_class: string;
  lender_partner_id?: string | null;
  lender_name?: string | null;
  loan_number?: string | null;
  upb: number;
  total_claim?: number | null;
  asking_price?: number | null;
  bid_price?: number | null;
  note_rate?: number | null;
  loan_status?: string;
  default_date?: string | null;
  lien_position?: string;
  maturity_date?: string | null;
  foreclosure_status?: string;
  collateral_value?: number | null;
  exit_strategy?: string | null;
  source?: string | null;
  assigned_to?: string | null;
  expected_close_date?: string | null;
  notes?: string | null;
};

// ---- Borrower loan tracker ("Track Your 1Oak Loan") ----
export const LOAN_STAGES = [
  "Preliminary",
  "Due Diligence Review",
  "Loan Commitment",
  "Conditions to Close",
  "Clear to Close",
  "Funding",
] as const;
export type LoanStage = (typeof LOAN_STAGES)[number];

export interface TrackerInfo {
  lead_id: string;
  active: boolean;
  borrower_emails: string[];
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface InviteResult {
  email: string;
  status: "invited" | "added" | "no_email" | "blocked" | "failed";
  message?: string;
}

export type BorrowerItemStatus = "needed" | "submitted" | "received" | "waived" | "pending" | "na";

export interface BorrowerTrackItem {
  id: string;
  task: string;
  description: string;
  mode: "upload" | "status";
  status: BorrowerItemStatus;
  // Replaces the default chip wording ("Issued", "Satisfied"...).
  status_label?: string;
  // Extra lines shown under the item (commitment amendments, estimated funding date).
  details?: string[];
  files: { id: string; file_name: string; submitted_at: string }[];
}

export interface BorrowerTrack {
  id: string;
  property: string;
  borrower: string | null;
  loan_stage: LoanStage;
  loan_stage_updated_at: string | null;
  updated_at: string | null;
  stages: LoanStage[];
  progress: { done: number; total: number };
  sections: { id: string; title: string; stage: LoanStage; items: BorrowerTrackItem[]; empty_note?: string }[];
}

// ---- Closing: loan commitment, conditions to close, clear to close ----
export interface ClosingCommitment {
  amendments: string[];
  term_sheet_date: string | null;
  issued_at: string | null;
  issued_by: string | null;
}

export interface ClosingClearToClose {
  est_funding_date: string | null;
  issued_at: string | null;
  issued_by: string | null;
}

export type ConditionStatus = "open" | "satisfied" | "waived";

export interface ClosingCondition {
  id: string;
  text: string;
  status: ConditionStatus;
  borrower_upload: boolean;
  created_at: string;
  status_at?: string | null;
  status_by?: string | null;
  borrower_submitted_at?: string | null;
  borrower_submitted_by?: string | null;
}

export interface ClosingData {
  commitment: ClosingCommitment;
  clear_to_close: ClosingClearToClose;
  conditions: ClosingCondition[];
}
