// Example Prospecting data for the demo: capital sources 1Oak could raise from. All fictional.
import { ASSOCIATES } from '@/data/model'
import type { FormDFiling, HiringSignal, Inquiry, OutreachBlock, Prospect, Touch, TouchKind, TouchOutcome } from './data'

const iso = (daysAgo: number, h = 10) => { const d = new Date(); d.setDate(d.getDate() - daysAgo); d.setHours(h, 0, 0, 0); return d.toISOString() }
const day = (daysAgo: number) => iso(daysAgo).slice(0, 10)
let n = 0
const touch = (kind: TouchKind, outcome: TouchOutcome | '', daysAgo: number, by: string, note = ''): Touch => ({ id: `tch${++n}`, kind, outcome, note, by, at: iso(daysAgo, 9 + (n % 7)), blockId: null })

type Row = [company: string, name: string, type: string, fit: Prospect['fit'], market: string, assets: string[], note: string, source: string]
const ROWS: Row[] = [
  ['Ashgrove Family Office', 'Celeste Ashgrove', 'Family office', 'High', 'TX', ['Multifamily', 'Bridge debt'], 'Allocates 15% to private credit; prefers senior secured.', 'Family office list, Q4'],
  ['Brightwater Holdings', 'Malcolm Reed', 'Family office', 'High', 'AZ', ['Real estate loans', 'Industrial'], 'Second-generation office; sold an HVAC business in 2024.', 'Family office list, Q4'],
  ['Corwin & Lyle Capital', 'Anita Corwin', 'Family office', 'Medium', 'CO', ['Multifamily'], 'Mostly equity; open to a debt sleeve.', 'Conference: IMN Private Credit'],
  ['Delacroix Family Trust', 'Paul Delacroix', 'Family office', 'High', 'FL', ['Retail', 'Bridge debt'], 'Asked for a sample statement at the conference.', 'Conference: IMN Private Credit'],
  ['Evergreen Pines Office', 'Ruth Ellingham', 'Family office', 'Medium', 'WA', ['Industrial', 'Real estate loans'], '', 'Family office list, Q4'],
  ['Fairmont Ridge Partners', 'Kenji Ota', 'Family office', 'Low', 'CA', ['Office'], 'Institutional style; minimum $10M.', 'Family office list, Q4'],
  ['Glenhaven Capital', 'Sofia Marchetti', 'Family office', 'High', 'TN', ['Construction', 'Multifamily'], 'Likes ground-up with completion guaranties.', 'Referral: Halden Family Office'],
  ['Hollister Wealth Partners', 'Derek Hollister', 'RIA / wealth manager', 'Medium', 'GA', ['Real estate loans'], 'RIA with 140 accredited clients.', 'RIA list'],
  ['Ivy Lane Advisors', 'Monica Ivy', 'RIA / wealth manager', 'Medium', 'NC', ['Real estate loans'], '', 'RIA list'],
  ['James Okafor', 'James Okafor', 'Private investor', 'High', 'AZ', ['Bridge debt', 'Self storage'], 'Orthopedic surgeon. Wants monthly income.', 'Referral: Priya Nandakumar'],
  ['Laura Bennington', 'Laura Bennington', 'Private investor', 'Medium', 'TX', ['Multifamily'], '', 'Website'],
  ['Marcus Tillman', 'Marcus Tillman', 'Private investor', 'High', 'NV', ['Bridge debt'], 'Exited a logistics company; $3M to place.', 'Referral: Ethan Marrow'],
  ['Naomi Fairchild', 'Naomi Fairchild', 'Private investor', 'Low', 'OR', ['Land'], 'Only land deals.', 'Website'],
  ['Oscar Lindgren', 'Oscar Lindgren', 'Private investor', 'Medium', 'MN', ['Real estate loans'], '', 'Accredited investor list'],
  ['Pemberton Syndicate', 'Grace Pemberton', 'Syndicate', 'High', 'CO', ['Industrial', 'Bridge debt'], '35 LPs; deploys $2M to $5M per quarter.', 'Form D filing'],
  ['Quarry Hill Investors', 'Tom Quarry', 'Syndicate', 'Medium', 'UT', ['Multifamily'], '', 'LinkedIn'],
  ['Riverstone Note Fund', 'Elaine Moss', 'Debt fund', 'High', 'TX', ['Notes / NPL', 'Real estate loans'], 'Buys senior participations; wants 9.5%+.', 'Form D filing'],
  ['Saltmarsh Credit Partners', 'Henry Vo', 'Debt fund', 'Medium', 'SC', ['Real estate loans'], '', 'Form D filing'],
  ['Tamarack Lending', 'Jill Tamarack', 'Private money lender', 'High', 'ID', ['Bridge debt', 'Construction'], 'Lends in Boise; looking to co-lend outside it.', 'Private lender list'],
  ['Upland Hard Money', 'Ray Upland', 'Private money lender', 'Medium', 'NM', ['Bridge debt'], '', 'Private lender list'],
  ['Vantage Point Insurance Co.', 'Priscilla Wong', 'Insurance / pension', 'Low', 'IL', ['Real estate loans'], 'Long approval cycle.', 'Conference: IMN Private Credit'],
  ['Westlake Community Bank', 'Arthur Lowe', 'Credit union / community bank', 'Medium', 'OK', ['Real estate loans'], 'Buys participations to hit CRE targets.', 'Bank list'],
  ['Yellowstone Family Partners', 'Beth Harlan', 'Family office', 'High', 'MT', ['Hospitality', 'Bridge debt'], '', 'Family office list, Q4'],
  ['Zephyr Capital Group', 'Leo Zhang', 'Syndicate', 'Medium', 'CA', ['Multifamily', 'Bridge debt'], '', 'LinkedIn'],
  ['Alder Creek Office', 'Simone Alder', 'Family office', 'Medium', 'WI', ['Self storage'], '', 'Family office list, Q4'],
  ['Bishop Lane Investors', 'Carl Bishop', 'Private investor', 'Medium', 'FL', ['Retail'], '', 'Website'],
  ['Cedarline Advisors', 'Dana Cedar', 'RIA / wealth manager', 'Low', 'NY', ['Real estate loans'], '', 'RIA list'],
  ['Dunmore Real Estate Co.', 'Frank Dunmore', 'Real estate operator', 'Medium', 'TN', ['Multifamily'], 'Operator with excess cash between projects.', 'Referral: Magnolia Street Development'],
]

export const seedProspects: Prospect[] = ROWS.map(([company, name, type, fit, market, assets, note, source], i) => {
  const assignee = i % 5 === 4 ? null : ASSOCIATES[i % ASSOCIATES.length]
  const by = assignee ?? ASSOCIATES[(i + 1) % ASSOCIATES.length]
  const touches: Touch[] = []
  if (i % 3 !== 2) touches.push(touch('Emailed', i % 4 === 0 ? 'Replied' : '', 2 + (i % 9), by))
  if (i % 4 === 0) touches.push(touch('Call', i % 8 === 0 ? 'Meeting booked' : 'Left message', 1 + (i % 5), by))
  if (i % 5 === 1) touches.push(touch('LinkedIn reachout', '', 4 + (i % 6), by))
  if (i % 6 === 3) touches.push(touch('Website reachout', 'No answer', 6, by))
  const booked = touches.some((t) => t.outcome === 'Meeting booked')
  const status: Prospect['status'] = name === 'Vantage Point Insurance Co.' ? 'Not a fit' : booked ? 'Meeting booked' : i === 3 || i === 11 ? 'Proposal sent' : touches.length ? 'Contacted' : 'New'
  const slug = company.toLowerCase().replace(/[^a-z]+/g, '')
  return {
    id: `pr${i + 1}`, name, company: type === 'Private investor' ? '' : company, email: `${name.split(' ')[0].toLowerCase()}@${slug}.example`, phone: `(${500 + i}) 555-0${(100 + i * 7) % 900}`,
    website: type === 'Private investor' ? '' : `https://www.${slug}.example/`, linkedin: '', market, type, fit, assets, note, source,
    status: i === 20 ? 'Not a fit' : status, assignee, at: day(20 + (i % 30)), touches, lastTouchAt: touches.reduce<string | null>((m, t) => (!m || t.at > m ? t.at : m), null),
    flag: booked || i === 3 ? 'Interested' : i === 0 || i === 16 ? 'Priority' : null, dqReason: i === 20 ? 'Too institutional' : '', comments: i === 3 ? [{ id: 'pc1', text: 'Wants to see the Halden statement format before a second call.', by: 'Griffin Hillier', at: iso(2) }] : [],
    importId: i < 9 ? 'imp1' : i < 20 ? 'imp2' : '', importFile: i < 9 ? 'Family offices - Q4.xlsx' : i < 20 ? 'Private capital research.csv' : '', hiring: null,
  }
})

const fd = (id: string, company: string, city: string, state: string, people: [string, string][], fundType: string, offering: number | null, sold: number, investors: number, filedDaysAgo: number, status: FormDFiling['status'] = 'New', screenReason = ''): FormDFiling => ({
  id, company, city, state, phone: `(555) 010-${id.slice(-2).padStart(4, '0')}`, people: people.map(([name, role]) => ({ name, role })), industry: 'Real Estate', fundType, entityType: 'Limited Partnership', yearInc: '2025',
  offering, sold, minInvestment: 100000, investors, firstSale: day(filedDaysAgo + 20), exemptions: ['06b'], filedAt: day(filedDaysAgo), type: 'D', url: 'https://www.sec.gov/cgi-bin/browse-edgar?action=getcurrent', screenReason,
  matchedProspectId: null, status, firstSeen: day(filedDaysAgo), prospectId: null,
})
export const seedFormD: FormDFiling[] = [
  fd('fd01', 'Mesa Verde Income Fund I, LP', 'Scottsdale', 'AZ', [['Daniel Kerr', 'Executive Officer'], ['Mesa Verde GP, LLC', 'Promoter']], 'Other Investment Fund', 25000000, 8400000, 31, 3),
  fd('fd02', 'Lonestar Senior Credit Fund II', 'Austin', 'TX', [['Patricia Gomez', 'Executive Officer']], 'Other Investment Fund', 50000000, 12000000, 44, 4),
  fd('fd03', 'Harborline Real Estate Debt Fund', 'Charleston', 'SC', [['Wes Avery', 'Director'], ['Kim Avery', 'Executive Officer']], 'Other Investment Fund', null, 3100000, 12, 5),
  fd('fd04', 'Copper State Bridge Lending LLC', 'Tucson', 'AZ', [['Rick Salazar', 'Executive Officer']], 'Pooled Investment Fund', 10000000, 2200000, 9, 6),
  fd('fd05', 'Summit Peak Multifamily Fund III', 'Denver', 'CO', [['Lauren Fitch', 'Executive Officer']], 'Other Investment Fund', 40000000, 39000000, 88, 8),
  fd('fd05b', 'Summit Peak Multifamily Fund III (Parallel)', 'Denver', 'CO', [['Lauren Fitch', 'Executive Officer']], 'Other Investment Fund', 15000000, 4000000, 18, 8),
  fd('fd06', 'Bluebonnet Note Partners', 'Houston', 'TX', [['Grant Mills', 'Executive Officer']], 'Other Investment Fund', 20000000, 6500000, 22, 10),
  fd('fd07', 'Great Lakes Private Credit Fund', 'Milwaukee', 'WI', [['Hannah Brecht', 'Executive Officer']], 'Other Investment Fund', 75000000, 18000000, 63, 12),
  fd('fd08', 'Palmetto SFR Holdings', 'Greenville', 'SC', [['Neil Shaw', 'Executive Officer']], 'Pooled Investment Fund', 5000000, 5000000, 14, 9, 'Screened', 'Fully raised'),
  fd('fd09', 'Riverstone Note Fund', 'Dallas', 'TX', [['Elaine Moss', 'Executive Officer']], 'Other Investment Fund', 30000000, 11000000, 40, 15, 'Added'),
]
seedFormD[seedFormD.length - 1].prospectId = 'pr17'

export const seedSignals: HiringSignal[] = [
  { id: 'hs1', company: 'Ashgrove Family Office', title: 'Director, Private Credit', website: 'https://www.ashgrovefamilyoffice.example/', city: 'Dallas', state: 'TX', remote: false, url: 'https://www.example.com/jobs/1', publisher: 'LinkedIn', postedAt: day(3), type: 'Family office', snippet: 'Build a private credit sleeve including real estate lending participations.', matchedProspectId: 'pr1', status: 'New', seenBy: [], firstSeen: day(2), prospectId: null, screenReason: '' },
  { id: 'hs2', company: 'Northgate Wealth', title: 'Alternative Investments Analyst', website: 'https://www.northgatewealth.example/', city: 'Phoenix', state: 'AZ', remote: false, url: 'https://www.example.com/jobs/2', publisher: 'Indeed', postedAt: day(5), type: 'RIA / wealth manager', snippet: 'Source and diligence private real estate debt for HNW clients.', matchedProspectId: null, status: 'New', seenBy: [], firstSeen: day(4), prospectId: null, screenReason: '' },
  { id: 'hs3', company: 'Granite Ridge Capital', title: 'VP, Real Estate Credit', website: 'https://www.graniteridge.example/', city: 'Salt Lake City', state: 'UT', remote: true, url: 'https://www.example.com/jobs/3', publisher: 'LinkedIn', postedAt: day(8), type: 'Debt fund', snippet: 'Lead participations and co-lending relationships with bridge originators.', matchedProspectId: null, status: 'New', seenBy: [], firstSeen: day(7), prospectId: null, screenReason: '' },
]

export const seedInquiries: Inquiry[] = [
  { id: 'iq1', firstName: 'Walter', firm: 'Kingsley Family Office', email: 'walter@kingsleyfo.example', phone: '(214) 555-0811', markets: 'TX, OK · $1M to $3M per loan', source: 'Invest with 1Oak form', at: iso(0, 9), status: 'New', seenBy: [], prospectId: null },
  { id: 'iq2', firstName: 'Rita', firm: 'Private investor', email: 'rita.p@example.com', phone: '', markets: 'Anywhere · $250K', source: 'Invest with 1Oak form', at: iso(2), status: 'New', seenBy: ['Griffin Hillier'], prospectId: null },
]

const mon = (() => { const d = new Date(); d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7)); return d.toISOString().slice(0, 10) })()
export const seedBlocks: OutreachBlock[] = [
  { id: 'bl1', title: 'Family office calls', channel: 'Call', assignee: 'Griffin Hillier', date: mon, start: '09:00', mins: 90, prospectIds: ['pr1', 'pr2', 'pr5', 'pr7', 'pr23'], done: [], createdBy: 'Griffin Hillier', createdAt: iso(1) },
  { id: 'bl2', title: 'Debt fund emails', channel: 'Emailed', assignee: 'Eric Thomas', date: mon, start: '13:00', mins: 60, prospectIds: ['pr17', 'pr18', 'pr15'], done: ['pr17'], createdBy: 'Eric Thomas', createdAt: iso(1) },
]
