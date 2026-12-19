// Example data for the 1Oak Portal demo. Every company, person, address, account and figure here is fictional, except the
// Palmara Capital Partners deal (see palmara.ts), copied from the live portal as an example card at the team's request.
import {
  ESCROW_TEMPLATE, addMonths, isoDay,
  type CalEvent, type Affiliate, type Alert, type Client, type Comment, type Deal, type DealDoc, type Draw, type InboxLead, type LedgerEntry, type Loan,
  type NplDeal, type Partner, type Participation, type Payment, type StageChange, type Submission, type SubmissionDoc, type SUItem, type Task,
} from './model'
import { PALMARA_COMMENTS, PALMARA_DEAL, PALMARA_HISTORY, PALMARA_TASKS } from './palmara'

const ts = (offset: number, h = 10) => { const d = new Date(); d.setDate(d.getDate() + offset); d.setHours(h, 15, 0, 0); return d.toISOString() }

// ---------------------------------------------------------------- affiliates
export const seedAffiliates: Affiliate[] = [
  { id: 'af1', type: 'CRE Broker', company: 'Northline Commercial', contact: 'Dana Pruitt', title: 'Senior VP, Capital Advisory', email: 'dana@northline.example', phone: '(602) 555-0141', city: 'Phoenix', state: 'AZ', agreement: 'Signed', fee: '1.0 pt on funded loans', priority: true, since: isoDay(-410), owner: 'Griffin Hillier', notes: 'Sends 2 to 3 bridge deals a month, mostly multifamily value-add in Phoenix and Tucson.', last_touch: ts(-3) },
  { id: 'af2', type: 'CRE Broker', company: 'Harbor & Pine Realty', contact: 'Marcus Oyelaran', title: 'Principal', email: 'marcus@harborpine.example', phone: '(813) 555-0188', city: 'Tampa', state: 'FL', agreement: 'Signed', fee: '0.75 pt', priority: false, since: isoDay(-260), owner: 'Richie Guerra', notes: 'Retail and mixed-use along the I-4 corridor.', last_touch: ts(-11) },
  { id: 'af3', type: 'CRE Broker', company: 'Summit Ridge Advisors', contact: 'Kelsey Brandt', title: 'Managing Director', email: 'kelsey@summitridge.example', phone: '(720) 555-0102', city: 'Denver', state: 'CO', agreement: 'Sent', fee: '1.0 pt', priority: false, since: isoDay(-45), owner: 'Eric Thomas', notes: 'New relationship. Industrial and flex in the Front Range.', last_touch: ts(-6) },
  { id: 'af4', type: 'CLO Broker', company: 'Arcline Structured Credit', contact: 'Tomas Reyes', title: 'Director, CRE CLO Desk', email: 'treyes@arcline.example', phone: '(212) 555-0177', city: 'New York', state: 'NY', agreement: 'Signed', fee: 'Pool pricing', priority: true, since: isoDay(-520), owner: 'Devin Hunter', notes: 'Takes seasoned bridge paper into CLO pools. Wants 12+ months of pay history.', last_touch: ts(-2) },
  { id: 'af5', type: 'CLO Broker', company: 'Meridian Loan Markets', contact: 'Hannah Choi', title: 'VP, Loan Sales', email: 'hchoi@meridianlm.example', phone: '(312) 555-0130', city: 'Chicago', state: 'IL', agreement: 'None', fee: 'n/a', priority: false, since: isoDay(-90), owner: 'Devin Hunter', notes: 'Possible buyer of note participations on stabilized multifamily.', last_touch: null },
  { id: 'af6', type: 'Lending Institution', company: 'First Mesa Bank', contact: 'Robert Lindqvist', title: 'SVP, Commercial Credit', email: 'rlindqvist@firstmesa.example', phone: '(480) 555-0119', city: 'Mesa', state: 'AZ', agreement: 'Signed', fee: 'Refers declines', priority: true, since: isoDay(-700), owner: 'Eric Thomas', notes: 'Refers deals the bank cannot do on timing or leverage. Takes our bridge loans out at stabilization.', last_touch: ts(-1) },
  { id: 'af7', type: 'Lending Institution', company: 'Lone Prairie Credit Union', contact: 'Celia Navarro', title: 'Business Lending Manager', email: 'cnavarro@lpcu.example', phone: '(512) 555-0155', city: 'Austin', state: 'TX', agreement: 'Sent', fee: 'Refers declines', priority: false, since: isoDay(-120), owner: 'Richie Guerra', notes: 'Construction declines over their hold limit.', last_touch: ts(-19) },
  { id: 'af8', type: 'Lending Institution', company: 'Cascade National Bank', contact: 'Owen Whitfield', title: 'Market President', email: 'owhitfield@cascadenb.example', phone: '(503) 555-0163', city: 'Portland', state: 'OR', agreement: 'None', fee: 'Takeout lender', priority: false, since: isoDay(-30), owner: 'Jeff Thomas', notes: 'Permanent takeout appetite for industrial under $10M.', last_touch: ts(-8) },
]

// ---------------------------------------------------------------- clients (borrowers)
export const seedClients: Client[] = [
  { id: 'cl1', name: 'Cactus Ridge Holdings LLC', kind: 'Repeat borrower', contact: 'Alan Whitcomb', email: 'alan@cactusridge.example', phone: '(602) 555-0210', city: 'Scottsdale', state: 'AZ', since: isoDay(-480), owner: 'Griffin Hillier', notes: 'Third loan with 1Oak. Value-add multifamily operator.' },
  { id: 'cl2', name: 'Bayshore Retail Partners LP', kind: 'Sponsor', contact: 'Nina Castellanos', email: 'nina@bayshorerp.example', phone: '(813) 555-0233', city: 'Tampa', state: 'FL', since: isoDay(-200), owner: 'Richie Guerra', notes: 'Grocery-anchored center repositioning.' },
  { id: 'cl3', name: 'Front Range Logistics Co.', kind: 'Borrower', contact: 'Peter Albrecht', email: 'peter@frlogistics.example', phone: '(303) 555-0219', city: 'Aurora', state: 'CO', since: isoDay(-150), owner: 'Eric Thomas', notes: 'Owner-user turned investor. Flex industrial.' },
  { id: 'cl4', name: 'Magnolia Street Development', kind: 'Sponsor', contact: 'Tasha Greer', email: 'tasha@magnoliastdev.example', phone: '(615) 555-0277', city: 'Nashville', state: 'TN', since: isoDay(-95), owner: 'Griffin Hillier', notes: 'Ground-up townhome construction, 24 units.' },
  { id: 'cl5', name: 'Saguaro Self Storage II LLC', kind: 'Borrower', contact: 'Victor Lam', email: 'victor@saguarostorage.example', phone: '(520) 555-0244', city: 'Tucson', state: 'AZ', since: isoDay(-60), owner: 'Richie Guerra', notes: 'Expansion of an existing facility.' },
  { id: 'cl6', name: 'Lakeview Hospitality Group', kind: 'Sponsor', contact: 'Imogen Hart', email: 'imogen@lakeviewhg.example', phone: '(608) 555-0291', city: 'Madison', state: 'WI', since: isoDay(-40), owner: 'Jeff Thomas', notes: 'Select-service hotel PIP and refinance.' },
  { id: 'cl7', name: 'Red Mesa Land Partners', kind: 'Borrower', contact: 'Javier Ortega', email: 'javier@redmesaland.example', phone: '(505) 555-0228', city: 'Albuquerque', state: 'NM', since: isoDay(-25), owner: 'Charlie Thomas', notes: 'Entitled residential land.' },
  { id: 'cl8', name: 'Pinecrest Office Ventures', kind: 'Borrower', contact: 'Sam Whitaker', email: 'sam@pinecrestov.example', phone: '(404) 555-0266', city: 'Atlanta', state: 'GA', since: isoDay(-18), owner: 'Eric Thomas', notes: 'Suburban office conversion to medical.' },
  { id: 'cl9', name: 'Harrow Lane Homes', kind: 'Borrower', contact: 'Gail Brennan', email: 'gail@harrowlane.example', phone: '(214) 555-0207', city: 'Dallas', state: 'TX', since: isoDay(-9), owner: 'Devin Hunter', notes: 'SFR portfolio refinance, 38 doors.' },
]

// ---------------------------------------------------------------- deals
type D = Partial<Deal> & Pick<Deal, 'id' | 'borrower' | 'property' | 'city' | 'state' | 'asset_class' | 'loan_type' | 'loan_amount' | 'value' | 'stage' | 'assigned_to'>
const deal = (d: D, age: number, inStage: number): Deal => ({
  contact_name: '', contact_email: '', contact_phone: '', lat: null, lng: null, purchase_price: null, rate: 11.5, term_months: 18, points: 2, exit_strategy: 'Refinance',
  prior_stage: null, lost_reason: null, idle: false, important: false, source: 'Direct', affiliate_id: null, client_id: null, created_at: ts(-age), stage_changed_at: ts(-inStage), expected_close: null,
  summary: '', highlights: [], shared_with: [], ...d,
})
export const seedDeals: Deal[] = [
  // Intake
  deal({ id: 'd1', borrower: 'Copperline Apartments LLC', contact_name: 'Ray Delgado', contact_email: 'ray@copperline.example', contact_phone: '(480) 555-0312', property: '2210 W Baseline Rd', city: 'Tempe', state: 'AZ', lat: 33.378, lng: -111.97, asset_class: 'Multifamily', loan_type: 'Bridge', loan_amount: 6800000, purchase_price: 9100000, value: 9600000, stage: 'Intake', assigned_to: 'Griffin Hillier', source: 'Affiliate', affiliate_id: 'af1', summary: '84-unit 1980s garden community. Seller-motivated sale, 18% loss-to-lease.', highlights: ['18% loss-to-lease', 'Sponsor owns 4 nearby assets'] }, 3, 3),
  deal({ id: 'd2', borrower: 'Gulf Breeze Plaza LLC', property: '700 Gulf Breeze Pkwy', city: 'Gulf Breeze', state: 'FL', lat: 30.357, lng: -87.164, asset_class: 'Retail', loan_type: 'Acquisition', loan_amount: 3150000, purchase_price: 4300000, value: 4500000, stage: 'Intake', assigned_to: 'Richie Guerra', source: 'Website' }, 2, 2),
  deal({ id: 'd3', borrower: 'Harrow Lane Homes', client_id: 'cl9', property: '38-home SFR portfolio', city: 'Dallas', state: 'TX', lat: 32.78, lng: -96.8, asset_class: 'Single-Family / SFR', loan_type: 'Refinance', loan_amount: 5400000, value: 8100000, stage: 'Intake', assigned_to: 'Devin Hunter', source: 'Meta Lead Ads', summary: 'Cash-out refinance on 38 scattered-site rentals, 96% occupied.' }, 9, 9),
  deal({ id: 'd4', borrower: 'Ironwood Flex Partners', property: '1450 Industrial Blvd', city: 'Reno', state: 'NV', lat: 39.53, lng: -119.81, asset_class: 'Industrial', loan_type: 'Acquisition', loan_amount: 4250000, purchase_price: 6000000, value: 6100000, stage: 'Intake', assigned_to: 'Eric Thomas', source: 'Affiliate', affiliate_id: 'af3' }, 1, 1),
  deal({ id: 'd5', borrower: 'Red Mesa Land Partners', client_id: 'cl7', property: 'Tract 9, Volterra Ranch', city: 'Albuquerque', state: 'NM', lat: 35.08, lng: -106.65, asset_class: 'Land', loan_type: 'Acquisition', loan_amount: 2100000, purchase_price: 3800000, value: 4000000, stage: 'Intake', assigned_to: 'Charlie Thomas', source: 'Direct', rate: 12.5, term_months: 12 }, 5, 5),
  // Qualified
  deal({ id: 'd6', important: true, borrower: 'Pinecrest Office Ventures', client_id: 'cl8', contact_name: 'Sam Whitaker', property: '3300 Peachtree Industrial', city: 'Duluth', state: 'GA', lat: 34.0, lng: -84.14, asset_class: 'Office', loan_type: 'Bridge', loan_amount: 7900000, purchase_price: 10200000, value: 11800000, stage: 'Qualified', assigned_to: 'Eric Thomas', source: 'Affiliate', affiliate_id: 'af6', summary: 'Conversion of a 62,000 sf suburban office to medical office. 40% pre-leased to a hospital system.', highlights: ['40% pre-leased to hospital system', 'Basis $165/sf'], shared_with: ['p1', 'p4'] }, 18, 6),
  deal({ id: 'd7', borrower: 'Lakeview Hospitality Group', client_id: 'cl6', property: '4400 E Washington Ave', city: 'Madison', state: 'WI', lat: 43.11, lng: -89.33, asset_class: 'Hospitality', loan_type: 'Refinance', loan_amount: 9200000, value: 13600000, stage: 'Qualified', assigned_to: 'Jeff Thomas', source: 'Direct', rate: 12, term_months: 24, summary: '118-key select-service hotel. Refinance of maturing CMBS plus a $1.4M PIP.', shared_with: ['p5'] }, 21, 4),
  deal({ id: 'd8', borrower: 'Silverleaf Storage Fund', property: '9 Commerce Way', city: 'Boise', state: 'ID', lat: 43.6, lng: -116.2, asset_class: 'Self-Storage', loan_type: 'Acquisition', loan_amount: 3600000, purchase_price: 5100000, value: 5300000, stage: 'Qualified', assigned_to: 'Richie Guerra', source: 'Website', idle: true }, 40, 31),
  deal({ id: 'd9', borrower: 'Union Mill Lofts LLC', property: '18 Mill St', city: 'Greenville', state: 'SC', lat: 34.85, lng: -82.4, asset_class: 'Mixed-Use', loan_type: 'Bridge', loan_amount: 5600000, value: 8200000, stage: 'Qualified', assigned_to: 'Griffin Hillier', source: 'Affiliate', affiliate_id: 'af2' }, 14, 8),
  deal({ id: 'd10', borrower: 'Canyon Creek Townhomes', property: '600 Canyon Creek Dr', city: 'Boulder', state: 'CO', lat: 40.02, lng: -105.27, asset_class: 'Multifamily', loan_type: 'Construction', loan_amount: 12400000, value: 18500000, stage: 'Qualified', assigned_to: 'Charlie Thomas', source: 'Affiliate', affiliate_id: 'af3', rate: 12.75, term_months: 24 }, 25, 12),
  // Submitted
  deal({ id: 'd11', important: true, borrower: 'Magnolia Street Development', client_id: 'cl4', contact_name: 'Tasha Greer', property: '1220 Magnolia St', city: 'Nashville', state: 'TN', lat: 36.16, lng: -86.78, asset_class: 'Multifamily', loan_type: 'Construction', loan_amount: 8750000, value: 13900000, stage: 'Submitted', assigned_to: 'Griffin Hillier', source: 'Repeat client', rate: 12.5, term_months: 24, points: 2.5, exit_strategy: 'Sale / Disposition', summary: '24 for-sale townhomes, fully entitled, permits in hand. GMP contract with a bonded GC.', highlights: ['Permits issued', 'GMP contract', '9 reservations with deposits'], shared_with: ['p1', 'p2', 'p3', 'p4', 'p5'] }, 33, 5),
  deal({ id: 'd12', borrower: 'Sterling Point Medical', property: '75 Sterling Pt', city: 'Charlotte', state: 'NC', lat: 35.22, lng: -80.84, asset_class: 'Office', loan_type: 'Acquisition', loan_amount: 4800000, purchase_price: 6600000, value: 6900000, stage: 'Submitted', assigned_to: 'Eric Thomas', source: 'Website', shared_with: ['p3'] }, 29, 9),
  deal({ id: 'd13', borrower: 'Tidewater Industrial LP', property: '5100 Terminal Blvd', city: 'Norfolk', state: 'VA', lat: 36.9, lng: -76.31, asset_class: 'Industrial', loan_type: 'Bridge', loan_amount: 6300000, value: 9400000, stage: 'Submitted', assigned_to: 'Devin Hunter', source: 'Affiliate', affiliate_id: 'af4', idle: true }, 52, 24),
  PALMARA_DEAL,
  deal({ id: 'd14', borrower: 'Bayshore Retail Partners LP', client_id: 'cl2', property: 'Bayshore Commons, 4100 W Kennedy', city: 'Tampa', state: 'FL', lat: 27.94, lng: -82.52, asset_class: 'Retail', loan_type: 'Refinance', loan_amount: 2700000, value: 4600000, stage: 'Submitted', assigned_to: 'Richie Guerra', source: 'Repeat client', summary: 'Second-phase refinance once the grocer opens.' }, 15, 3),
  // Escrow
  deal({ id: 'd15', important: true, borrower: 'Front Range Logistics Co.', client_id: 'cl3', contact_name: 'Peter Albrecht', contact_email: 'peter@frlogistics.example', contact_phone: '(303) 555-0219', property: '2700 S Abilene St', city: 'Aurora', state: 'CO', lat: 39.67, lng: -104.83, asset_class: 'Industrial', loan_type: 'Acquisition', loan_amount: 5250000, purchase_price: 7400000, value: 7700000, stage: 'Escrow', assigned_to: 'Eric Thomas', source: 'Affiliate', affiliate_id: 'af3', rate: 11.25, term_months: 18, expected_close: isoDay(9), summary: 'Two-building flex industrial, 88,000 sf, 92% leased.', shared_with: ['p1', 'p2', 'p4'] }, 61, 12),
  deal({ id: 'd16', borrower: 'Saguaro Self Storage II LLC', client_id: 'cl5', contact_name: 'Victor Lam', property: '8800 E Speedway Blvd', city: 'Tucson', state: 'AZ', lat: 32.24, lng: -110.82, asset_class: 'Self-Storage', loan_type: 'Construction', loan_amount: 3900000, value: 6200000, stage: 'Escrow', assigned_to: 'Richie Guerra', source: 'Affiliate', affiliate_id: 'af1', rate: 12, term_months: 18, expected_close: isoDay(16), summary: 'Expansion of 410 climate-controlled units on an existing 92%-occupied facility.', shared_with: ['p3', 'p5'] }, 58, 7),
  deal({ id: 'd17', borrower: 'Cactus Ridge Holdings LLC', client_id: 'cl1', contact_name: 'Alan Whitcomb', property: '1500 N Hayden Rd', city: 'Scottsdale', state: 'AZ', lat: 33.46, lng: -111.91, asset_class: 'Multifamily', loan_type: 'Bridge', loan_amount: 7350000, purchase_price: 9800000, value: 10400000, stage: 'Escrow', assigned_to: 'Griffin Hillier', source: 'Repeat client', rate: 11.5, term_months: 24, expected_close: isoDay(4), summary: '96-unit value-add, third loan with this sponsor.', shared_with: ['p1', 'p2'] }, 44, 19),
  // Financed
  deal({ id: 'd18', borrower: 'Cactus Ridge Holdings LLC', client_id: 'cl1', property: '4020 E Camelback Rd', city: 'Phoenix', state: 'AZ', lat: 33.5, lng: -111.99, asset_class: 'Multifamily', loan_type: 'Bridge', loan_amount: 6100000, value: 8700000, stage: 'Financed', assigned_to: 'Griffin Hillier', source: 'Affiliate', affiliate_id: 'af1', rate: 11.75, term_months: 24 }, 300, 270),
  deal({ id: 'd19', borrower: 'Bayshore Retail Partners LP', client_id: 'cl2', property: 'Bayshore Commons, 4100 W Kennedy', city: 'Tampa', state: 'FL', lat: 27.94, lng: -82.52, asset_class: 'Retail', loan_type: 'Bridge', loan_amount: 4400000, value: 6300000, stage: 'Financed', assigned_to: 'Richie Guerra', source: 'Affiliate', affiliate_id: 'af2', rate: 12, term_months: 18 }, 230, 190),
  deal({ id: 'd20', borrower: 'Cactus Ridge Holdings LLC', client_id: 'cl1', property: '7700 E McDowell Rd', city: 'Scottsdale', state: 'AZ', lat: 33.46, lng: -111.92, asset_class: 'Multifamily', loan_type: 'Acquisition', loan_amount: 3900000, value: 5600000, stage: 'Financed', assigned_to: 'Griffin Hillier', source: 'Repeat client', rate: 11.25, term_months: 18 }, 520, 480),
  deal({ id: 'd21', borrower: 'Magnolia Street Development', client_id: 'cl4', property: '402 Lischey Ave', city: 'Nashville', state: 'TN', lat: 36.19, lng: -86.76, asset_class: 'Land', loan_type: 'Acquisition', loan_amount: 2350000, value: 3900000, stage: 'Financed', assigned_to: 'Eric Thomas', source: 'Direct', rate: 12.5, term_months: 12 }, 120, 88),
  // Closed out
  deal({ id: 'd22', borrower: 'Westgate Motor Inn', property: '210 Route 66', city: 'Flagstaff', state: 'AZ', lat: 35.2, lng: -111.65, asset_class: 'Hospitality', loan_type: 'Bridge', loan_amount: 1900000, value: 2100000, stage: 'Disqualified', prior_stage: 'Intake', assigned_to: 'Richie Guerra', lost_reason: 'LTV over 90%, no additional collateral' }, 70, 60),
  deal({ id: 'd23', borrower: 'Clearwater Office Park', property: '1 Clearwater Plz', city: 'Clearwater', state: 'FL', lat: 27.96, lng: -82.8, asset_class: 'Office', loan_type: 'Refinance', loan_amount: 8800000, value: 10100000, stage: 'Lost', prior_stage: 'Submitted', assigned_to: 'Eric Thomas', lost_reason: 'Borrower took a bank quote at 8.9%' }, 90, 41),
  deal({ id: 'd24', borrower: 'Harbor Freight Terminal', property: '44 Port Rd', city: 'Savannah', state: 'GA', lat: 32.08, lng: -81.09, asset_class: 'Industrial', loan_type: 'Bridge', loan_amount: 5100000, value: 6400000, stage: 'Lost', prior_stage: 'Qualified', assigned_to: 'Devin Hunter', lost_reason: 'Went unresponsive after soft quote' }, 80, 30),
  // Tracked for NPL eligibility
  deal({ id: 'd25', borrower: 'Elm Court Apartments', property: '900 Elm Ct', city: 'Tulsa', state: 'OK', lat: 36.15, lng: -95.99, asset_class: 'Multifamily', loan_type: 'Bridge', loan_amount: 4100000, value: 4800000, stage: 'NPL Eligibility', prior_stage: 'Qualified', assigned_to: 'Jeff Thomas', summary: 'Current lender in default; note may trade.' }, 65, 14),
]

// ---------------------------------------------------------------- partners
const payout = (bank: string, account: string, method: 'ACH' | 'Wire' = 'Wire') => ({ method, bank, account, routing: '•••••' + account.slice(-4), verified: true })
export const seedPartners: Partner[] = [
  { id: 'p1', name: 'Halden Family Office', type: 'Family office', status: 'Active', contact: 'Rosalind Halden', email: 'rosalind@haldenfo.example', phone: '(480) 555-0401', city: 'Paradise Valley', state: 'AZ', commitment: 10000000, min_ticket: 500000, max_ticket: 3000000, target_yield: 10, assets: ['Multifamily', 'Industrial'], markets: ['AZ', 'CO', 'TX'], lead: 'Devin Hunter', since: isoDay(-540), prospect_id: null, payout: payout('Western Alliance Bank', '40020931'), processing_fee_pct: 0.5, servicing_spread: 1.5, notes: 'Prefers first-position bridge under 70% LTV. Quarterly review call.' },
  { id: 'p2', name: 'Marrow Creek Capital', type: 'Private money lender', status: 'Active', contact: 'Ethan Marrow', email: 'ethan@marrowcreek.example', phone: '(214) 555-0422', city: 'Dallas', state: 'TX', commitment: 6000000, min_ticket: 250000, max_ticket: 2000000, target_yield: 10.5, assets: ['Multifamily', 'Industrial', 'Retail'], markets: ['TX', 'AZ', 'CO', 'FL'], lead: 'Eric Thomas', since: isoDay(-400), prospect_id: null, payout: payout('Frost Bank', '77310455', 'ACH'), processing_fee_pct: 0.5, servicing_spread: 1.25, notes: 'Fast to commit. Will take construction with a completion guaranty.' },
  { id: 'p3', name: 'Priya Nandakumar', type: 'Private investor', status: 'Active', contact: 'Dr. Priya Nandakumar', email: 'priya.n@example.com', phone: '(602) 555-0477', city: 'Phoenix', state: 'AZ', commitment: 1500000, min_ticket: 100000, max_ticket: 500000, target_yield: 10, assets: ['Self-Storage', 'Office'], markets: ['AZ', 'NC'], lead: 'Charlie Thomas', since: isoDay(-210), prospect_id: null, payout: payout('Chase', '99812006', 'ACH'), processing_fee_pct: 0.75, servicing_spread: 1.5, notes: 'Physician investor. Monthly distributions by ACH.' },
  { id: 'p4', name: 'Westbrook Syndicate', type: 'Syndicate', status: 'Active', contact: 'Corinne Westbrook', email: 'corinne@westbrooksyn.example', phone: '(303) 555-0415', city: 'Denver', state: 'CO', commitment: 4000000, min_ticket: 250000, max_ticket: 1500000, target_yield: 11, assets: ['Industrial', 'Office', 'Multifamily'], markets: ['CO', 'GA', 'TN'], lead: 'Devin Hunter', since: isoDay(-160), prospect_id: null, payout: payout('FirstBank', '30044781'), processing_fee_pct: 0.5, servicing_spread: 1.25, notes: '22 LPs. Needs 10 days to call capital.' },
  { id: 'p5', name: 'Calloway Family Trust', type: 'Family office', status: 'Onboarding', contact: 'Henry Calloway', email: 'henry@callowaytrust.example', phone: '(608) 555-0450', city: 'Madison', state: 'WI', commitment: 8000000, min_ticket: 1000000, max_ticket: 4000000, target_yield: 10, assets: ['Hospitality', 'Self-Storage', 'Multifamily'], markets: ['WI', 'AZ', 'TN'], lead: 'Jeff Thomas', since: isoDay(-20), prospect_id: null, payout: { method: 'Wire', bank: 'Associated Bank', account: '51190023', routing: '•••••0023', verified: false }, processing_fee_pct: 0.5, servicing_spread: 1.5, notes: 'Converted from Prospecting. Subscription docs out for signature; wire instructions not yet verified.' },
]

// One partner's piece of one deal
export const seedParticipations: Participation[] = [
  { id: 'pp1', deal_id: 'd18', partner_id: 'p1', amount: 2000000, status: 'Funded', partner_rate: 10.25, funded_on: isoDay(-270), at: ts(-280), note: '' },
  { id: 'pp2', deal_id: 'd18', partner_id: 'p2', amount: 1500000, status: 'Funded', partner_rate: 10.5, funded_on: isoDay(-270), at: ts(-278), note: '' },
  { id: 'pp3', deal_id: 'd19', partner_id: 'p2', amount: 1500000, status: 'Funded', partner_rate: 10.75, funded_on: isoDay(-190), at: ts(-200), note: '' },
  { id: 'pp4', deal_id: 'd19', partner_id: 'p3', amount: 400000, status: 'Funded', partner_rate: 10.5, funded_on: isoDay(-190), at: ts(-198), note: '' },
  { id: 'pp5', deal_id: 'd20', partner_id: 'p1', amount: 1500000, status: 'Repaid', partner_rate: 10, funded_on: isoDay(-480), at: ts(-490), note: 'Repaid at maturity' },
  { id: 'pp6', deal_id: 'd21', partner_id: 'p4', amount: 1000000, status: 'Funded', partner_rate: 11.25, funded_on: isoDay(-88), at: ts(-95), note: '' },
  { id: 'pp7', deal_id: 'd21', partner_id: 'p3', amount: 250000, status: 'Funded', partner_rate: 11, funded_on: isoDay(-88), at: ts(-94), note: '' },
  { id: 'pp8', deal_id: 'd15', partner_id: 'p1', amount: 1750000, status: 'Committed', partner_rate: 9.75, funded_on: null, at: ts(-10), note: '' },
  { id: 'pp9', deal_id: 'd15', partner_id: 'p4', amount: 1000000, status: 'Committed', partner_rate: 10, funded_on: null, at: ts(-8), note: '' },
  { id: 'pp10', deal_id: 'd17', partner_id: 'p2', amount: 2000000, status: 'Committed', partner_rate: 10.25, funded_on: null, at: ts(-15), note: '' },
  { id: 'pp11', deal_id: 'd17', partner_id: 'p1', amount: 1000000, status: 'Indicated', partner_rate: 10, funded_on: null, at: ts(-2), note: 'Wants to see the appraisal first' },
  { id: 'pp12', deal_id: 'd16', partner_id: 'p3', amount: 300000, status: 'Committed', partner_rate: 10.5, funded_on: null, at: ts(-6), note: '' },
  { id: 'pp13', deal_id: 'd11', partner_id: 'p2', amount: 1500000, status: 'Indicated', partner_rate: 11, funded_on: null, at: ts(-1), note: '' },
]

// ---------------------------------------------------------------- loans (loan administration on the Clients tab)
const escrow = (doneKeys: string[]) => ESCROW_TEMPLATE.map((e) => ({ ...e, done: doneKeys.includes(e.key) }))
function payments(close: string, principal: number, rate: number, months: number, paidThrough: number): Payment[] {
  const monthly = Math.round((principal * rate) / 100 / 12)
  return Array.from({ length: months }, (_, i) => {
    const due = addMonths(close.slice(0, 8) + '01', i + 1)
    const past = due < isoDay(0)
    const status = i < paidThrough ? 'Paid' : past ? 'Late' : i === paidThrough ? 'Due' : 'Upcoming'
    return { id: `pay-${close}-${i}`, due, interest: monthly, principal: i === months - 1 ? principal : 0, status, paid_on: i < paidThrough ? addMonths(due, 0).slice(0, 8) + '03' : null } as Payment
  })
}
function draws(list: [string, number, Draw['status'], number][]): Draw[] {
  return list.map(([line, amount, status, offset], i) => ({ id: `dr${i}-${line}`, n: i + 1, line, amount, status, target: isoDay(offset), funded_on: status === 'Funded' ? isoDay(offset) : null, note: '' }))
}
// paidThrough: how many payments are paid. A negative number counts back from today: -1 leaves the latest past-due payment
// unpaid (late), 0 means every past-due payment is paid. Keeps the seed sensible whatever day the demo is opened.
const loan = (l: Omit<Loan, 'payments' | 'first_payment' | 'maturity'> & { paidThrough: number }): Loan => {
  const { paidThrough, ...rest } = l
  const pastDue = Array.from({ length: l.term_months }, (_, i) => addMonths(l.close_date.slice(0, 8) + '01', i + 1)).filter((d) => d < isoDay(0)).length
  const paid = paidThrough > 0 ? paidThrough : Math.max(0, pastDue + paidThrough)
  return { ...rest, first_payment: addMonths(l.close_date.slice(0, 8) + '01', 1), maturity: addMonths(l.close_date, l.term_months), payments: l.status === 'Escrow' ? [] : payments(l.close_date, l.principal, l.rate, l.term_months, paid) }
}
const title = (company: string, officer: string, file_no: string, wire_verified = true) => ({ company, officer, phone: '(800) 555-0190', file_no, wire_verified })
export const seedLoans: Loan[] = [
  loan({ id: 'ln1', deal_id: 'd18', client_id: 'cl1', loan_no: '1OAK-2026-014', status: 'Funded', principal: 6100000, rate: 11.75, term_months: 24, points: 2, default_rate: 18, close_date: isoDay(-270), extension: { options: 2, months: 6, fee_pct: 0.5, used: 0 }, interest_reserve: 360000, holdback: 900000, borrower_bank: { bank: 'Western Alliance Bank', account: '22918804', routing: '•••••8804', autopay: true, verified: true }, title: title('Pioneer Title Agency', 'Lisa Moreno', 'PTA-55129'), draws: draws([['Unit interiors, phase 1', 300000, 'Funded', -200], ['Unit interiors, phase 2', 300000, 'Funded', -120], ['Clubhouse and amenities', 180000, 'Approved', 3], ['Exterior paint and signage', 120000, 'Scheduled', 45]]), escrow: escrow(ESCROW_TEMPLATE.map((e) => e.key)), paidThrough: 0 }),
  loan({ id: 'ln2', deal_id: 'd19', client_id: 'cl2', loan_no: '1OAK-2026-021', status: 'Funded', principal: 4400000, rate: 12, term_months: 18, points: 2, default_rate: 18, close_date: isoDay(-190), extension: { options: 1, months: 6, fee_pct: 1, used: 0 }, interest_reserve: 220000, holdback: 650000, borrower_bank: { bank: 'Truist', account: '60031177', routing: '•••••1177', autopay: false, verified: true }, title: title('Gulf Coast Title Co.', 'Brian Hale', 'GCT-90412'), draws: draws([['Grocer TI allowance', 400000, 'Funded', -60], ['Facade and parking lot', 150000, 'Inspection', -2], ['Outparcel pad prep', 100000, 'Scheduled', 60]]), escrow: escrow(ESCROW_TEMPLATE.map((e) => e.key)), paidThrough: -1 }),
  loan({ id: 'ln3', deal_id: 'd20', client_id: 'cl1', loan_no: '1OAK-2025-031', status: 'Paid off', principal: 3900000, rate: 11.25, term_months: 18, points: 2, default_rate: 18, close_date: isoDay(-480), extension: { options: 1, months: 6, fee_pct: 0.5, used: 0 }, interest_reserve: 0, holdback: 0, borrower_bank: { bank: 'Western Alliance Bank', account: '22918804', routing: '•••••8804', autopay: true, verified: true }, title: title('Pioneer Title Agency', 'Lisa Moreno', 'PTA-49011'), draws: [], escrow: escrow(ESCROW_TEMPLATE.map((e) => e.key)), paidThrough: 18 }),
  loan({ id: 'ln4', deal_id: 'd21', client_id: 'cl4', loan_no: '1OAK-2026-027', status: 'Funded', principal: 2350000, rate: 12.5, term_months: 12, points: 2, default_rate: 18, close_date: isoDay(-88), extension: { options: 2, months: 3, fee_pct: 0.5, used: 0 }, interest_reserve: 150000, holdback: 0, borrower_bank: { bank: 'Pinnacle Bank', account: '81400926', routing: '•••••0926', autopay: true, verified: true }, title: title('Music City Title', 'Andre Fields', 'MCT-30877'), draws: [], escrow: escrow(ESCROW_TEMPLATE.map((e) => e.key)), paidThrough: 0 }),
  loan({ id: 'ln5', deal_id: 'd15', client_id: 'cl3', loan_no: '1OAK-2026-033', status: 'Escrow', principal: 5250000, rate: 11.25, term_months: 18, points: 2, default_rate: 18, close_date: isoDay(9), extension: { options: 1, months: 6, fee_pct: 0.5, used: 0 }, interest_reserve: 250000, holdback: 400000, borrower_bank: { bank: 'FirstBank', account: '10456632', routing: '•••••6632', autopay: true, verified: false }, title: title('Rocky Mountain Title', 'Jenna Kowalski', 'RMT-71290', false), draws: draws([['Dock doors and LED retrofit', 250000, 'Scheduled', 60], ['Roof, building B', 150000, 'Scheduled', 120]]), escrow: escrow(['ts', 'app', 'entity', 'bg', 'appraisal', 'title', 'insurance']), paidThrough: 0 }),
  loan({ id: 'ln6', deal_id: 'd16', client_id: 'cl5', loan_no: '1OAK-2026-034', status: 'Escrow', principal: 3900000, rate: 12, term_months: 18, points: 2, default_rate: 18, close_date: isoDay(16), extension: { options: 1, months: 6, fee_pct: 1, used: 0 }, interest_reserve: 280000, holdback: 2600000, borrower_bank: { bank: 'Chase', account: '55021873', routing: '•••••1873', autopay: false, verified: false }, title: title('Desert Sun Title', 'Ana Ruiz', 'DST-11873', false), draws: draws([['Site work and foundations', 650000, 'Scheduled', 45], ['Vertical framing and roof', 900000, 'Scheduled', 110], ['Climate systems and doors', 700000, 'Scheduled', 170], ['Final and certificate of occupancy', 350000, 'Scheduled', 230]]), escrow: escrow(['ts', 'app', 'entity', 'bg']), paidThrough: 0 }),
  loan({ id: 'ln7', deal_id: 'd17', client_id: 'cl1', loan_no: '1OAK-2026-035', status: 'Escrow', principal: 7350000, rate: 11.5, term_months: 24, points: 2, default_rate: 18, close_date: isoDay(4), extension: { options: 2, months: 6, fee_pct: 0.5, used: 0 }, interest_reserve: 420000, holdback: 1100000, borrower_bank: { bank: 'Western Alliance Bank', account: '22918804', routing: '•••••8804', autopay: true, verified: true }, title: title('Pioneer Title Agency', 'Lisa Moreno', 'PTA-58840'), draws: draws([['Interior renovations, 48 units', 700000, 'Scheduled', 40], ['Pool and amenities', 400000, 'Scheduled', 110]]), escrow: escrow(['ts', 'app', 'entity', 'bg', 'appraisal', 'pca', 'title', 'survey', 'insurance', 'wire']), paidThrough: 0 }),
]

// The partner's accounting snapshot: fundings, fees, distributions paid and scheduled, built from participations and loan payments
export function buildLedger(parts: Participation[], loans: Loan[], partners: Partner[]): LedgerEntry[] {
  const out: LedgerEntry[] = []
  for (const p of parts) {
    if (!p.funded_on) continue
    const ln = loans.find((l) => l.deal_id === p.deal_id)
    const partner = partners.find((x) => x.id === p.partner_id)
    if (!ln || !partner) continue
    out.push({ id: `${p.id}-f`, partner_id: p.partner_id, deal_id: p.deal_id, date: p.funded_on, kind: 'Funding', amount: -p.amount, status: 'Paid', memo: `Funded into ${ln.loan_no}` })
    out.push({ id: `${p.id}-fee`, partner_id: p.partner_id, deal_id: p.deal_id, date: p.funded_on, kind: 'Processing fee', amount: -Math.round((p.amount * partner.processing_fee_pct) / 100), status: 'Paid', memo: `${partner.processing_fee_pct}% processing fee` })
    const monthly = Math.round((p.amount * p.partner_rate) / 100 / 12)
    ln.payments.forEach((pay, i) => {
      // Distributions go out on the 10th, after the borrower's payment on the 1st
      const date = pay.due.slice(0, 8) + '10'
      const status = pay.status === 'Paid' ? 'Paid' : date < isoDay(0) ? 'Due' : 'Scheduled'
      if (i > 0 && status === 'Scheduled' && out.filter((e) => e.id.startsWith(`${p.id}-i`) && e.status === 'Scheduled').length >= 3) return
      out.push({ id: `${p.id}-i${i}`, partner_id: p.partner_id, deal_id: p.deal_id, date, kind: 'Interest distribution', amount: monthly, status, memo: `${p.partner_rate}% on ${ln.loan_no}` })
    })
    if (p.status === 'Repaid') out.push({ id: `${p.id}-r`, partner_id: p.partner_id, deal_id: p.deal_id, date: ln.maturity, kind: 'Principal return', amount: p.amount, status: 'Paid', memo: `${ln.loan_no} paid off` })
  }
  return out.sort((a, b) => b.date.localeCompare(a.date))
}

// ---------------------------------------------------------------- NPL notes
export const seedNpl: NplDeal[] = [
  { id: 'n1', property: '311 Harbor View Dr', city: 'Corpus Christi', state: 'TX', lat: 27.8, lng: -97.4, asset_class: 'Multifamily', seller: 'Regional bank, special assets', upb: 3400000, bid: 2350000, value: 3900000, loan_status: 'Non-Performing', lien: '1st Lien', foreclosure: 'Notice of default filed', stage: 'Underwriting', assigned_to: 'Jeff Thomas', created_at: ts(-20), notes: '' },
  { id: 'n2', property: '58 Oak Hollow Ln', city: 'Birmingham', state: 'AL', lat: 33.52, lng: -86.8, asset_class: 'Retail', seller: 'Debt fund liquidation', upb: 1800000, bid: null, value: 2300000, loan_status: 'Sub-Performing', lien: '1st Lien', foreclosure: 'None', stage: 'Intake', assigned_to: 'Charlie Thomas', created_at: ts(-4), notes: '' },
  { id: 'n3', property: '1200 Riverside Pkwy', city: 'Sacramento', state: 'CA', lat: 38.58, lng: -121.49, asset_class: 'Office', seller: 'CMBS special servicer', upb: 5200000, bid: 3100000, value: 4600000, loan_status: 'Non-Performing', lien: '1st Lien', foreclosure: 'Sale scheduled', stage: 'Escrow', assigned_to: 'Eric Thomas', created_at: ts(-48), notes: '' },
  { id: 'n4', property: '77 Quarry Rd', city: 'Columbus', state: 'OH', lat: 39.96, lng: -83.0, asset_class: 'Industrial', seller: 'Private lender', upb: 950000, bid: 720000, value: 1400000, loan_status: 'Re-Performing', lien: '1st Lien', foreclosure: 'None', stage: 'Closed', assigned_to: 'Jeff Thomas', created_at: ts(-110), notes: '' },
]

// ---------------------------------------------------------------- leads inbox
export const seedInbox: InboxLead[] = [
  { id: 'i1', name: 'Morgan Ellis', company: 'Ellis Capital Group', email: 'morgan@elliscg.example', phone: '(702) 555-0612', source: 'Website', affiliate_id: null, loan_amount: 4500000, asset_class: 'Multifamily', loan_type: 'Bridge', city: 'Henderson', state: 'NV', message: '60-unit acquisition, closing in 45 days. Need 75% LTC.', status: 'New', assignee: null, at: ts(0, 8) },
  { id: 'i2', name: 'Chris Navarro', company: 'Navarro Builders', email: 'chris@navarrob.example', phone: '(512) 555-0688', source: 'Affiliate', affiliate_id: 'af7', loan_amount: 6200000, asset_class: 'Single-Family / SFR', loan_type: 'Construction', city: 'Georgetown', state: 'TX', message: 'Referred by Lone Prairie CU. 31-lot build-to-rent.', status: 'New', assignee: 'Richie Guerra', at: ts(-1) },
  { id: 'i3', name: 'Joan Whitley', company: '', email: 'jwhitley@example.com', phone: '(904) 555-0601', source: 'Meta Lead Ads', affiliate_id: null, loan_amount: 900000, asset_class: 'Retail', loan_type: 'Refinance', city: 'Jacksonville', state: 'FL', message: '', status: 'New', assignee: null, at: ts(-1, 15) },
  { id: 'i4', name: 'Dev Patel', company: 'Kestrel Hotels', email: 'dev@kestrelhotels.example', phone: '(615) 555-0644', source: 'Website', affiliate_id: null, loan_amount: 11000000, asset_class: 'Hospitality', loan_type: 'Refinance', city: 'Franklin', state: 'TN', message: 'Maturing CMBS in March.', status: 'Contacted', assignee: 'Jeff Thomas', at: ts(-4) },
  { id: 'i5', name: 'Lena Fischer', company: 'Fischer Industrial', email: 'lena@fischerind.example', phone: '(316) 555-0699', source: 'Affiliate', affiliate_id: 'af6', loan_amount: 3300000, asset_class: 'Industrial', loan_type: 'Acquisition', city: 'Wichita', state: 'KS', message: 'Bank decline on timing; closes in 3 weeks.', status: 'Reviewed', assignee: 'Eric Thomas', at: ts(-6) },
  { id: 'i6', name: 'Alan Whitcomb', company: 'Saguaro Flats Holdings LLC', email: 'alan@saguaroflats.example', phone: '(480) 555-0172', source: 'Affiliate', affiliate_id: 'af1', loan_amount: 6400000, asset_class: 'Multifamily', loan_type: 'Acquisition', city: 'Mesa', state: 'AZ', message: '1840 W Southern Ave. 64-unit value-add acquisition at $8.9M; sponsor owns 410 units in the Valley.', status: 'New', assignee: 'Griffin Hillier', at: ts(0, 9), submission_id: 'sub1', deal_id: null },
  { id: 'i7', name: 'Victor Lam', company: 'Ridgeway Logistics Partners', email: 'vlam@ridgewaylp.example', phone: '(704) 555-0139', source: 'Affiliate', affiliate_id: 'af4', loan_amount: 12500000, asset_class: 'Industrial', loan_type: 'Refinance', city: 'Charlotte', state: 'NC', message: '4100 Westinghouse Blvd. Cash-out refinance of a 214,000 SF, 94% leased distribution building; bank maturity in March.', status: 'Reviewed', assignee: 'Eric Thomas', at: ts(-2, 15), submission_id: 'sub2', deal_id: null },
]

// ---------------------------------------------------------------- tasks, comments, history, docs, alerts
export const seedTasks: Task[] = [
  { id: 't1', title: 'Order appraisal', deal_id: 'd16', assignee: 'Richie Guerra', due: isoDay(1), status: 'Open', created_at: ts(-5) },
  { id: 't2', title: 'Verify wire instructions by phone', deal_id: 'd15', assignee: 'Eric Thomas', due: isoDay(2), status: 'Open', created_at: ts(-3) },
  { id: 't3', title: 'Term Sheet', deal_id: 'd11', assignee: 'Griffin Hillier', due: isoDay(0), status: 'Open', created_at: ts(-2) },
  { id: 't4', title: 'Rent Comps', deal_id: 'd1', assignee: 'Griffin Hillier', due: isoDay(3), status: 'Open', created_at: ts(-1) },
  { id: 't5', title: 'Send Calloway subscription docs reminder', deal_id: null, assignee: 'Jeff Thomas', due: isoDay(-1), status: 'Open', created_at: ts(-6) },
  { id: 't6', title: 'Broker BOV', deal_id: 'd6', assignee: 'Eric Thomas', due: isoDay(5), status: 'Open', created_at: ts(-4) },
  { id: 't7', title: 'Request Call', deal_id: 'd7', assignee: 'Jeff Thomas', due: isoDay(-2), status: 'Done', created_at: ts(-9) },
  { id: 't8', title: 'Inspect draw 3 (facade)', deal_id: 'd19', assignee: 'Richie Guerra', due: isoDay(1), status: 'Open', created_at: ts(-2) },
  ...PALMARA_TASKS,
]
export const seedComments: Comment[] = [
  { id: 'c1', deal_id: 'd11', author: 'Griffin Hillier', body: 'GC confirmed the GMP holds through Q2. Shared with all five partners.', at: ts(-1, 14) },
  { id: 'c2', deal_id: 'd11', author: 'Devin Hunter', body: 'Marrow Creek indicated $1.5M. Halden wants the completion guaranty first.', at: ts(-1, 16) },
  { id: 'c3', deal_id: 'd15', author: 'Eric Thomas', body: 'Title cleared the old easement. Waiting on wire verification.', at: ts(-2, 11) },
  { id: 'c4', deal_id: 'd6', author: 'Charlie Thomas', body: 'Hospital LOI is signed, not the lease. Price it as 40% pre-leased with a holdback.', at: ts(-3, 9) },
  ...PALMARA_COMMENTS,
]
export const seedHistory: StageChange[] = seedDeals.filter((d) => d.id !== PALMARA_DEAL.id).flatMap((d) => [
  { id: `h-${d.id}-0`, deal_id: d.id, from: null, to: 'Intake' as const, by: d.assigned_to, at: d.created_at },
  ...(d.stage !== 'Intake' ? [{ id: `h-${d.id}-1`, deal_id: d.id, from: (d.prior_stage ?? 'Intake'), to: d.stage, by: d.assigned_to, at: d.stage_changed_at }] : []),
])
seedHistory.push(...PALMARA_HISTORY)
const doc = (id: string, deal_id: string, name: string, category: string, size: string, by: string, age: number): DealDoc => ({ id, deal_id, name, category, size, by, at: ts(-age) })
export const seedDocs: DealDoc[] = [
  doc('f1', 'd11', 'Magnolia GMP Contract.pdf', 'Purchase Agreements', '2.4 MB', 'Griffin Hillier', 6),
  doc('f2', 'd11', 'Building permits.pdf', 'Title Documents', '880 KB', 'Griffin Hillier', 6),
  doc('f3', 'd11', 'Construction budget v3.xlsx', 'Property Financials', '96 KB', 'Griffin Hillier', 4),
  doc('f4', 'd15', 'Rent roll Nov 2026.xlsx', 'Property Financials', '120 KB', 'Eric Thomas', 14),
  doc('f5', 'd15', 'Appraisal - 2700 S Abilene.pdf', 'BOV & Appraisals', '8.1 MB', 'Eric Thomas', 5),
  doc('f6', 'd15', 'Prelim title report.pdf', 'Title Documents', '1.2 MB', 'Eric Thomas', 7),
  doc('f7', 'd6', 'Hospital LOI.pdf', 'Leases', '410 KB', 'Eric Thomas', 8),
  doc('f8', 'd17', 'T12 and rent roll.xlsx', 'Property Financials', '210 KB', 'Griffin Hillier', 20),
]
export const seedAlerts: Alert[] = [
  { id: 'a1', message: 'Marrow Creek Capital indicated $1.5M on 1220 Magnolia St', deal_id: 'd11', by: 'Partner portal', at: ts(-1, 16), read: false },
  { id: 'a2', message: 'Draw 3 on Bayshore Commons is waiting for inspection', deal_id: 'd19', by: 'Richie Guerra', at: ts(-2), read: false },
  { id: 'a3', message: 'Front Range Logistics closes in 9 days; wire not verified', deal_id: 'd15', by: 'Eric Thomas', at: ts(-2, 12), read: true },
]

// ---------------------------------------------------------------- calendar events
// Offsets in days from today, so the demo always opens with deadlines due today, this week and next.
const dow = (target: number, weeks = 0) => { const t = new Date().getDay(); return ((target - t + 7) % 7) + weeks * 7 }
const ev = (e: Partial<CalEvent> & Pick<CalEvent, 'id' | 'kind' | 'title' | 'assignees'> & { in: number }): CalEvent => {
  const { in: offset, ...rest } = e
  return { deliverable: null, time: null, mins: null, deal_id: null, inbox_id: null, prospect_id: null, partner_id: null, client_id: null, note: '', done: false, created_by: 'Eric Thomas', created_at: ts(-3), date: isoDay(offset), ...rest }
}
export const seedEvents: CalEvent[] = [
  // Deliverables on deals and intake leads: these are what heat up the cards
  ev({ id: 'ev1', kind: 'Deliverable', deliverable: 'Term Sheet', title: 'Term Sheet: 1220 Magnolia St', deal_id: 'd11', assignees: ['Charlie Thomas', 'Devin Hunter'], in: 0, note: 'Borrower wants it before their lender call tomorrow. Use the 12-month IO structure with the completion guaranty.' }),
  ev({ id: 'ev2', kind: 'Deliverable', deliverable: 'Soft Quote', title: 'Soft Quote: 3300 Peachtree Industrial', deal_id: 'd6', assignees: ['Charlie Thomas'], in: 1, note: 'Price as 40% pre-leased with a TI/LC holdback.' }),
  ev({ id: 'ev3', kind: 'Deliverable', deliverable: 'Soft Quote / Term Sheet', title: 'Soft Quote / Term Sheet: 18 Mill St', deal_id: 'd9', assignees: ['Devin Hunter', 'Charlie Thomas'], in: 2 }),
  ev({ id: 'ev4', kind: 'Deliverable', deliverable: 'Term Sheet', title: 'Term Sheet: 75 Sterling Pt', deal_id: 'd12', assignees: ['Devin Hunter'], in: -1, note: 'Waiting on the medical tenant estoppel; send with it as a condition if it does not arrive.' }),
  ev({ id: 'ev5', kind: 'Deliverable', deliverable: 'Soft Quote', title: 'Soft Quote: 2210 W Baseline Rd', deal_id: 'd1', assignees: ['Charlie Thomas', 'Devin Hunter'], in: 4 }),
  ev({ id: 'ev6', kind: 'Deliverable', deliverable: 'Soft Quote', title: 'Soft Quote: 1450 Industrial Blvd', deal_id: 'd4', assignees: ['Devin Hunter'], in: 9 }),
  ev({ id: 'ev7', kind: 'Deliverable', deliverable: 'Term Sheet', title: 'Term Sheet: 5100 Terminal Blvd', deal_id: 'd13', assignees: ['Charlie Thomas'], in: 6 }),
  ev({ id: 'ev8', kind: 'Deliverable', deliverable: 'Soft Quote', title: 'Soft Quote: Ellis Capital Group lead', inbox_id: 'i1', assignees: ['Charlie Thomas', 'Devin Hunter'], in: 3, note: 'Website lead. Need deal info first; quote off the T-12 when it lands.' }),
  ev({ id: 'ev9', kind: 'Deliverable', deliverable: 'Underwriting memo', title: 'Credit memo: 4400 E Washington Ave', deal_id: 'd7', assignees: ['Griffin Hillier'], in: 5 }),
  ev({ id: 'ev10', kind: 'Deadline', title: 'Appraisal due: 8800 E Speedway Blvd', deal_id: 'd16', assignees: ['Richie Guerra'], in: 3 }),
  // Prospect and partner follow-ups (Prospecting is worked by the three associates)
  ev({ id: 'ev11', kind: 'Follow-up', title: 'Follow up: Ashgrove Family Office', prospect_id: 'pr1', assignees: ['Griffin Hillier'], in: 1, time: '10:30', mins: 30, note: 'Send the Halden-style statement sample, then book the second call.' }),
  ev({ id: 'ev12', kind: 'Follow-up', title: 'Follow up: Riverstone Note Fund', prospect_id: 'pr17', assignees: ['Richie Guerra'], in: 2, time: '14:00', mins: 30 }),
  ev({ id: 'ev13', kind: 'Follow-up', title: 'Follow up: Delacroix Family Trust', prospect_id: 'pr4', assignees: ['Eric Thomas'], in: 0, time: '15:30', mins: 30 }),
  ev({ id: 'ev14', kind: 'Follow-up', title: 'Partner check-in: Marrow Creek Capital', partner_id: 'p2', assignees: ['Devin Hunter', 'Eric Thomas'], in: 4, time: '11:00', mins: 45 }),
  ev({ id: 'ev15', kind: 'Follow-up', title: 'Extension conversation: Bayshore Retail', client_id: 'cl2', assignees: ['Richie Guerra'], in: 6, time: '09:30', mins: 30 }),
  // Call blocks and meetings
  ev({ id: 'ev16', kind: 'Call block', title: 'Private investor calls', assignees: ['Richie Guerra'], in: dow(3), time: '09:00', mins: 90 }),
  ev({ id: 'ev17', kind: 'Call block', title: 'Broker calls: Phoenix CRE', assignees: ['Griffin Hillier'], in: dow(4), time: '13:00', mins: 60 }),
  ev({ id: 'ev18', kind: 'Meeting', title: 'Weekly pipeline meeting', assignees: ['Eric Thomas', 'Griffin Hillier', 'Richie Guerra', 'Charlie Thomas', 'Devin Hunter', 'Jeff Thomas'], in: dow(1), time: '08:30', mins: 60 }),
  ev({ id: 'ev19', kind: 'Meeting', title: 'Weekly pipeline meeting', assignees: ['Eric Thomas', 'Griffin Hillier', 'Richie Guerra', 'Charlie Thomas', 'Devin Hunter', 'Jeff Thomas'], in: dow(1, 1), time: '08:30', mins: 60 }),
  ev({ id: 'ev20', kind: 'Meeting', title: 'Credit committee: Magnolia & Sterling', deal_id: 'd11', assignees: ['Charlie Thomas', 'Jeff Thomas', 'Eric Thomas'], in: dow(5), time: '10:00', mins: 60 }),
  ev({ id: 'ev21', kind: 'Site visit', title: 'Site visit: 2210 W Baseline Rd', deal_id: 'd1', assignees: ['Griffin Hillier'], in: 2, time: '08:00', mins: 120 }),
  ev({ id: 'ev22', kind: 'Site visit', title: 'Draw inspection walk: Bayshore Commons', deal_id: 'd19', assignees: ['Richie Guerra'], in: 1, time: '13:30', mins: 90 }),
  ev({ id: 'ev23', kind: 'Deliverable', deliverable: 'Soft Quote', title: 'Soft Quote: 600 Canyon Creek Dr', deal_id: 'd10', assignees: ['Charlie Thomas'], in: -4, done: true }),
]

// ---------------------------------------------------------------- affiliate deal packages (submitted from the affiliate portal)
const su = (side: SUItem['side'], label: string, amount: number, note = ''): SUItem => ({ id: `${side}-${label}`, side, label, amount, note })
const file = (name: string, size: string, daysAgo = 0): { name: string; size: string; at: string } => ({ name, size, at: ts(-daysAgo, 9) })
const pkgDoc = (key: string, files: { name: string; size: string; at: string }[], missing_reason: string | null = null, missing_note = ''): SubmissionDoc => ({ key, files, missing_reason, missing_note })

export const seedSubmissions: Submission[] = [
  {
    id: 'sub1', ref: 'AFF-2401', affiliate_id: 'af1', submitted_by: 'Dana Pruitt', at: ts(0, 9), inbox_id: 'i6',
    borrower: { entity: 'Saguaro Flats Holdings LLC', sponsors: 'Alan Whitcomb, Nina Castellanos', contact: 'Alan Whitcomb', email: 'alan@saguaroflats.example', phone: '(480) 555-0172', experience: '14 years; 410 units owned across 9 Phoenix-area properties; 3 full-cycle value-add exits', net_worth: 18500000, liquidity: 2900000, credit: '740+' },
    property: { address: '1840 W Southern Ave', city: 'Mesa', state: 'AZ', asset_class: 'Multifamily', units: 64, sf: 51200, year_built: 1984, occupancy: 91, noi: 498000 },
    request: { loan_type: 'Acquisition', loan_amount: 6400000, term_months: 24, close_by: isoDay(38), purchase_price: 8900000, as_is_value: 9100000, stabilized_value: 11200000, exit_strategy: 'Refinance' },
    narrative: 'Off-market purchase from a long-time owner. Rents sit about $175 under the submarket; the sponsor plans interior upgrades on turnover and a new amenity area, then refinances into agency debt in year two.',
    sources_uses: [
      su('source', '1Oak senior loan', 6400000), su('source', 'Sponsor cash equity', 3440000, 'Sponsor and two LPs'),
      su('use', 'Purchase price', 8900000), su('use', 'Closing costs', 178000), su('use', 'Renovation / CapEx', 384000, '$6,000 per unit on turnover'), su('use', 'Interest reserve', 160000, '3 months'), su('use', 'Broker / origination fees', 218000),
    ],
    docs: [
      pkgDoc('rent_roll', [file('Saguaro Flats rent roll - Nov 2026.xlsx', '182 KB')]),
      pkgDoc('t12', [file('Saguaro Flats T-12 Dec25-Nov26.xlsx', '96 KB')]),
      pkgDoc('tax_bill', [file('Maricopa County tax bill 2026.pdf', '412 KB')]),
      pkgDoc('insurance', [file('Insurance dec page.pdf', '230 KB')]),
      pkgDoc('pfs', [file('PFS - Alan Whitcomb.pdf', '1.1 MB'), file('PFS - Nina Castellanos.pdf', '980 KB')]),
      pkgDoc('reo', [file('Whitcomb schedule of REO.xlsx', '64 KB')]),
      pkgDoc('entity', [file('Saguaro Flats Holdings operating agreement.pdf', '2.2 MB')]),
      pkgDoc('psa', [file('Executed PSA - 1840 W Southern.pdf', '3.4 MB')]),
      pkgDoc('payoff', [], 'Not applicable to this deal', ''),
      pkgDoc('budget', [file('Turnover renovation budget.xlsx', '58 KB')]),
      pkgDoc('valuation', [], 'Will provide after a term sheet', 'Borrower will order the appraisal once terms are agreed'),
      pkgDoc('photos', [file('Property photos.zip', '24.6 MB')]),
    ],
  },
  {
    id: 'sub2', ref: 'AFF-2398', affiliate_id: 'af4', submitted_by: 'Tomas Reyes', at: ts(-2, 15), inbox_id: 'i7',
    borrower: { entity: 'Ridgeway Logistics Partners', sponsors: 'Victor Lam', contact: 'Victor Lam', email: 'vlam@ridgewaylp.example', phone: '(704) 555-0139', experience: '22 years in Southeast industrial; 3.1M SF owned', net_worth: 41000000, liquidity: 4200000, credit: '720-739' },
    property: { address: '4100 Westinghouse Blvd', city: 'Charlotte', state: 'NC', asset_class: 'Industrial', units: 6, sf: 214000, year_built: 1999, occupancy: 94, noi: 1342000 },
    request: { loan_type: 'Refinance', loan_amount: 12500000, term_months: 18, close_by: isoDay(70), purchase_price: 0, as_is_value: 19800000, stabilized_value: 21400000, exit_strategy: 'Permanent Takeout' },
    narrative: 'Bank loan matures in March and the bank is shrinking its CRE book. Six tenants, 4.6-year WALT, the largest is a national 3PL on 38% of the building. Cash-out funds dock and roof work and repays a sponsor line.',
    sources_uses: [
      su('source', '1Oak senior loan', 12500000), su('source', 'Existing equity in the property', 0),
      su('use', 'Existing debt payoff', 10900000, 'Cascade National, matures March'), su('use', 'Renovation / CapEx', 780000, 'Roof and 8 dock levelers'), su('use', 'Closing costs', 245000), su('use', 'Interest reserve', 300000), su('use', 'Broker / origination fees', 275000),
    ],
    docs: [
      pkgDoc('rent_roll', [file('Westinghouse rent roll.xlsx', '74 KB', 2)]),
      pkgDoc('t12', [file('4100 Westinghouse T-12.pdf', '310 KB', 2)]),
      pkgDoc('tax_bill', [], 'Requested from the borrower, not yet received', 'Mecklenburg bill expected this week'),
      pkgDoc('insurance', [], 'Requested from the borrower, not yet received', ''),
      pkgDoc('pfs', [], 'Borrower declined to share at this stage', 'Sponsor will share the PFS under NDA after a soft quote'),
      pkgDoc('reo', [file('Ridgeway portfolio summary.pdf', '1.4 MB', 2)]),
      pkgDoc('entity', [], 'Will provide after a term sheet', ''),
      pkgDoc('psa', [], 'Not applicable to this deal', 'Refinance'),
      pkgDoc('payoff', [file('Cascade National loan statement.pdf', '188 KB', 2)]),
      pkgDoc('budget', [file('Roof and dock capex bids.pdf', '2.0 MB', 2)]),
      pkgDoc('valuation', [], 'Other', '2024 appraisal is stale; the bank is sharing its 2026 BOV next week'),
      pkgDoc('photos', [file('Aerials.pdf', '8.8 MB', 2)]),
    ],
  },
]
