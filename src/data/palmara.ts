// Palmara Capital Partners LLC, 751 & 755 S Clark St, Chicago.
// Unlike the rest of the demo, this deal is copied from the live portal (portal.1oaklending.com) as an example card,
// at the team's request, on Dec 19, 2026: deal fields, the full underwriting (asset mix, sale and rent comps, P&L, debt,
// notes), the term sheet, comments, deal chat, tasks and stage history. The data room was not copied.
import type { Comment, Deal, StageChange, Task } from './model'
import type { Underwriting } from '../orig/utils/underwriting'
import type { TermSheetData } from '../orig/utils/termSheet'
import type { LeadExtras } from '../orig/bridge'

export const PALMARA_ID = 'd-palmara'

export const PALMARA_DEAL: Deal = {
  id: PALMARA_ID,
  borrower: 'Palmara Capital Partners LLC',
  contact_name: 'Oliver Jones',
  contact_email: 'oliver@palmaragroups.com',
  contact_phone: '(678) 709-4308',
  property: '751 & 755 S Clark St',
  city: 'Chicago',
  state: 'IL',
  lat: 41.8726,
  lng: -87.6309,
  asset_class: 'Multifamily',
  loan_type: 'Acquisition',
  loan_amount: 2530000,
  purchase_price: 3000000,
  value: 3000000,
  rate: 12, // TBD on the deal; 12% is the rate in the underwriting and on the term sheet
  term_months: 18,
  points: 1.5,
  exit_strategy: 'Permanent Takeout',
  stage: 'Submitted',
  prior_stage: null,
  lost_reason: null,
  idle: false,
  important: false,
  assigned_to: 'Eric Thomas',
  source: '',
  affiliate_id: null,
  client_id: null,
  created_at: '2026-09-29T14:12:11.435Z',
  stage_changed_at: '2026-12-17T18:42:27.693Z',
  expected_close: null,
  summary: '',
  highlights: [],
  shared_with: [],
}

export const PALMARA_EXTRAS: LeadExtras = {
  equity_contribution: 650000,
  last_sale_date: null,
  last_sale_price: null,
  sponsor_names: ['Michael Rickets', 'Bennett Hayes'],
  use_of_proceeds: [{ category: 'Renovation', amount: 180000 }],
  notes: null,
  exec_summary_filename: null,
  exec_summary_uploaded_at: null,
  additional_addresses: [],
  year_built: null,
  year_renovated: null,
  important: false,
  updated_at: '2026-12-19T16:56:13.482Z',
}

export const PALMARA_UW_SAVED = { updated_at: '2026-12-19T16:56:13.482Z', updated_by: 'Eric Thomas' }

export const PALMARA_UW: Underwriting = {
  version: 1,
  mix: [
    { id: 'rcm42mt4', type: 'Retail', sf: 4800, units: 1, currentRent: 14169.84, proformaRent: 14170, leaseStart: '', leaseEnd: '', description: 'Half Sour / Anchor Restaurant', subtype: 'Restaurant' },
    { id: 'zewq8f9i', type: 'Office', sf: 1800, units: 1, currentRent: 3321, proformaRent: 3321, leaseStart: '', leaseEnd: '', description: 'Suite 200 / Rockey Structures, LLC', subtype: 'Traditional' },
    { id: '4tqc5fqt', type: 'Multifamily', sf: 500, units: 1, currentRent: 1995, proformaRent: 1995, leaseStart: '', leaseEnd: '', description: 'Unit 201', subtype: 'Studio / 1 Bath' },
    { id: '9y77jg1i', type: 'Multifamily', sf: 500, units: 1, currentRent: 1995, proformaRent: 1995, leaseStart: '', leaseEnd: '', description: 'Unit 202', subtype: 'Studio / 1 Bath' },
    { id: 'wigeshnq', type: 'Multifamily', sf: 500, units: 1, currentRent: 1995, proformaRent: 1995, leaseStart: '', leaseEnd: '', description: 'Unit 203', subtype: 'Studio / 1 Bath' },
    { id: '06m5zuss', type: 'Multifamily', sf: 2000, units: 1, currentRent: 4500, proformaRent: 5650, leaseStart: '', leaseEnd: '', description: 'Unit 300 3 BD/2.5BA + Loft', subtype: '3 Bed / 2.5 Bath' },
    { id: '2wci47v4', type: 'Multifamily', sf: 3800, units: 1, currentRent: 8500, proformaRent: 8950, leaseStart: '', leaseEnd: '', description: 'Penthouse 3BD / 2.5BA + Rooftop + Balconies', subtype: '3 Bed / 2.5 Bath' },
  ],
  saleComps: [
    { id: 'ejk7thpx', address: '1012 W Randolph St, Chicago, IL 60607', type: 'Retail', saleDate: '2026-06-25', price: 4050000, sf: 6788, capRate: 0, include: true, status: 'Sold', yearBuilt: 1923, lat: 41.8845408, lon: -87.6527459, geoFor: '1012 W Randolph St, Chicago, IL 60607' },
    { id: '5le90igi', address: '1104 W Madison St, Chicago, IL 60607', type: 'Retail', saleDate: '2026-10-09', price: 3000000, sf: 8502, capRate: 6.51, include: true, status: 'Sold', daysOnMarket: 189, yearBuilt: 1870, units: 5, note: 'Sale Notes: On October 9, 2026, Milstein Properties, a Private Investor, and Laurens Restorations, INC sold this 5-unit, 8,502 SF apartment building to 1104 Madison LLC for $3,000,000, or approximately $600,000 per unit. The asset was on the market for 189 days with an initial asking price of $3,125,000, reflecting a 6.25% cap rate at the list price. The sale closed at a cap rate of 6.51%. Built in 1870, the three-story masonry building underwent a full gut renovation in 2016 and features high-end, condo-quality finishes throughout. The unit mix consists of one studio, three two-bedroom/two-bath units, and one three-bedroom/two-bath unit. The buyer financed the acquisition with a $2,000,000 loan. The information in the comparable has been verified by the listing broker.  (has restaurant on first floor)', lat: 41.8818385, lon: -87.654715, geoFor: '1104 W Madison St, Chicago, IL 60607' },
    { id: 'w7uozv1v', address: '1454 W 18th St, Chicago, IL 60608', type: 'Retail', saleDate: '2026-09-17', price: 2100000, sf: 6180, capRate: 0, include: true, status: 'Sold', lat: 41.8580354, lon: -87.6634151, geoFor: '1454 W 18th St, Chicago, IL 60608' },
    { id: '31lbhg7q', address: '1411 W Taylor St, Chicago, IL 60607', type: 'Retail', saleDate: '2026-05-29', price: 2125000, sf: 7200, capRate: 0, include: true, status: 'Sold', yearBuilt: 1912, lat: 41.8691379, lon: -87.662143, geoFor: '1411 W Taylor St, Chicago, IL 60607' },
    { id: 'ydmwg34c', address: '1113 W Randolph St, Chicago, IL 60607', type: 'Retail', saleDate: '2026-04-21', price: 3150000, sf: 11375, capRate: 0, include: true, status: 'Sold', daysOnMarket: 278, yearBuilt: 1924, lat: 41.8844675, lon: -87.6551038, geoFor: '1113 W Randolph St, Chicago, IL 60607' },
    { id: '9qv5uqpm', address: '1515 W 17th St, Chicago, IL 60608', type: 'Multifamily', saleDate: '2026-08-20', price: 880000, sf: 4158, capRate: 5.67, include: true, status: 'Sold', daysOnMarket: 32, yearBuilt: 1888, units: 6, lat: 41.8585443, lon: -87.6644796, geoFor: '1515 W 17th St, Chicago, IL 60608' },
    { id: 'z07hhvkr', address: '2007 S Allport St, Chicago, IL 60608', type: 'Multifamily', saleDate: '2026-08-18', price: 3050000, sf: 12658, capRate: 7, include: true, status: 'Sold', yearBuilt: 1885, units: 13, lat: 41.8549094, lon: -87.6573197, geoFor: '2007 S Allport St, Chicago, IL 60608' },
    { id: '9ivw6xf3', address: '1344 W 19th St, Chicago, IL 60608', type: 'Multifamily', saleDate: '2026-08-05', price: 1550000, sf: 8200, capRate: 7.77, include: false, status: 'Sold', daysOnMarket: 120, yearBuilt: 1890, units: 7, note: 'This is affordable housing - 14.3% vacancy at sale.', lat: 41.8562924, lon: -87.6605763, geoFor: '1344 W 19th St, Chicago, IL 60608' },
    { id: 'azx4spao', address: '1441 W Cullerton St, Chicago, IL 60608', type: 'Multifamily', saleDate: '2026-07-28', price: 1200000, sf: 5148, capRate: 6.47, include: true, status: 'Sold', yearBuilt: 1990, units: 6, lat: 41.8549156, lon: -87.6628234, geoFor: '1441 W Cullerton St, Chicago, IL 60608' },
    { id: 'qj7qsx9z', address: '1114 W Polk St, Chicago, IL 60607', type: 'Multifamily', saleDate: '2026-07-24', price: 740000, sf: 3897, capRate: 0, include: true, status: 'Sold', daysOnMarket: 35, yearBuilt: 1893, units: 3, lat: 41.8720102, lon: -87.654888, geoFor: '1114 W Polk St, Chicago, IL 60607' },
    { id: 'm8cl6fhs', address: '1843 S Racine Ave, Chicago, IL 60608', type: 'Multifamily', saleDate: '2026-07-20', price: 1850000, sf: 7500, capRate: 0, include: true, status: 'Sold', units: 9, yearBuilt: 1884, lat: 41.8567199, lon: -87.6560961, geoFor: '1843 S Racine Ave, Chicago, IL 60608' },
    { id: 'zy501vu9', address: '1333 W Flournoy St, Chicago, IL 60607', type: 'Multifamily', saleDate: '2026-06-25', price: 910000, sf: 4700, capRate: 0, include: true, status: 'Sold', yearBuilt: 1884, units: 5, daysOnMarket: 225, lat: 41.873062, lon: -87.6605266, geoFor: '1333 W Flournoy St, Chicago, IL 60607' },
    { id: 'xqgievmf', address: '1001 W 16th St, Chicago, IL 60608', type: 'Multifamily', saleDate: '2026-04-06', price: 875000, sf: 2500, capRate: 7, include: true, status: 'Sold', yearBuilt: 1872, units: 4, lat: 41.8596606, lon: -87.6510962, geoFor: '1001 W 16th St, Chicago, IL 60608' },
    { id: 'jxil3vj4', address: '1445 W 16th St, Chicago, IL 60608', type: 'Multifamily', saleDate: '2026-02-24', price: 1095000, sf: 4000, capRate: 0, include: true, status: 'Sold', daysOnMarket: 94, yearBuilt: 1888, units: 4, note: 'SF needs to be verified', lat: 41.8593876, lon: -87.6630985, geoFor: '1445 W 16th St, Chicago, IL 60608' },
    { id: 'jig6z0h3', address: '1946 S Racine Ave, Chicago, IL 6068', type: 'Multifamily', saleDate: '2026-01-20', price: 2453000, sf: 12168, capRate: 7.95, include: true, status: 'Sold', daysOnMarket: 153, yearBuilt: 1888, units: 10, lat: 41.8551829, lon: -87.6566579, geoFor: '1946 S Racine Ave, Chicago, IL 6068' },
  ],
  rentComps: [
    { id: 'eznjf7d1', address: '906 Wabash Ave, Chicago, IL 60605', type: 'Retail', sf: 3500, rentPsf: 29, leaseType: 'NNN', include: false, status: 'Leased', leaseDate: '2026-09-28', subtype: 'Inline / Shop', rentBasis: 'yr', lat: 41.8992897, lon: -87.6270508, geoFor: '906 Wabash Ave, Chicago, IL 60605' },
    { id: 'ri1z296q', address: '321 S Jefferson St, Chicago, IL 60661', type: 'Retail', sf: 3700, rentPsf: 30, leaseType: 'NNN', include: true, status: 'Leased', leaseDate: '2026-04-25', subtype: 'Restaurant', rentBasis: 'yr', lat: 41.8773473, lon: -87.6420954, geoFor: '321 S Jefferson St, Chicago, IL 60661' },
    { id: '2cgfa0im', address: '850 S Clark St, Chicago, IL 60605', type: 'Retail', sf: 5290, rentPsf: 30, leaseType: 'NNN', include: true, status: 'Leased', leaseDate: '2025-10-06', subtype: 'Restaurant', rentBasis: 'yr', lat: 41.8711398, lon: -87.6312248, geoFor: '850 S Clark St, Chicago, IL 60605' },
    { id: 'l4ddncnj', address: '1058 W Chicago Ave, Chicago, IL 60642', type: 'Retail', sf: 2338, rentPsf: 40, leaseType: 'NNN', include: true, status: 'For Lease', subtype: 'Restaurant', rentBasis: 'yr', lat: 41.8964137, lon: -87.6549259, geoFor: '1058 W Chicago Ave, Chicago, IL 60642' },
    { id: 'ywonkwqf', address: '49 E Cermak Rd, Chicago, IL 60616', type: 'Retail', sf: 3162, rentPsf: 32, leaseType: 'NNN', include: true, status: 'For Lease', subtype: 'Restaurant', rentBasis: 'yr', lat: 41.8526421, lon: -87.6251103, geoFor: '49 E Cermak Rd, Chicago, IL 60616' },
    { id: 'fyx8ibac', address: '401 LaSalle St, Chicago, IL 60605', type: 'Retail', sf: 1391, rentPsf: 44, leaseType: 'Full Service / Gross', include: true, rentBasis: 'yr', subtype: 'Restaurant', status: 'For Lease', lat: 41.8766615, lon: -87.6314883, geoFor: '401 LaSalle St, Chicago, IL 60605' },
    { id: 'rs69wtrh', address: '234 S Wabash Ave, Chicago, IL 60604', type: 'Retail', sf: 2200, rentPsf: 50, leaseType: 'NNN', include: true, status: 'For Lease', subtype: 'Restaurant', rentBasis: 'yr', lat: 41.8785293, lon: -87.6264739, geoFor: '234 S Wabash Ave, Chicago, IL 60604' },
    { id: '0pyfa215', address: '525 S Dearborn St, Chicago, IL 60605', type: 'Multifamily', sf: 550, rentPsf: 39.1636, leaseType: 'Modified Gross', include: true, subtype: 'Studio / 1 Bath', status: 'For Lease', rentBasis: 'mo', rentMo: 1795, lat: 41.8751463, lon: -87.6289614, geoFor: '525 S Dearborn St, Chicago, IL 60605' },
    { id: '35847vau', address: '2 E 8th St, Chicago, IL 60605', type: 'Multifamily', sf: 480, rentPsf: 49.25, leaseType: 'Modified Gross', include: true, subtype: 'Studio / 1 Bath', status: 'For Lease', rentBasis: 'mo', rentMo: 1970, lat: 41.871894, lon: -87.627294, geoFor: '2 E 8th St, Chicago, IL 60605' },
    { id: 'vfb9y8a4', address: '800 S Wells St, Chicago, IL 60607', type: 'Multifamily', sf: 567, rentPsf: 46.5608, leaseType: 'Modified Gross', include: true, subtype: 'Studio / 1 Bath', status: 'For Lease', rentBasis: 'mo', rentMo: 2200, lat: 41.8714088, lon: -87.6342374, geoFor: '800 S Wells St, Chicago, IL 60607' },
    { id: 'smg5i31j', address: '40 E 9th St, Chicago, IL 60605', type: 'Multifamily', sf: 546, rentPsf: 43.9341, leaseType: 'Modified Gross', include: true, subtype: 'Studio / 1 Bath', status: 'For Lease', rentBasis: 'mo', rentMo: 1999, lat: 41.870624, lon: -87.6265356, geoFor: '40 E 9th St, Chicago, IL 60605' },
    { id: 'p0xb6373', address: '40 E 9th St, Chicago, IL 60605', type: 'Multifamily', sf: 350, rentPsf: 68.5714, leaseType: 'Modified Gross', include: true, subtype: 'Studio / 1 Bath', status: 'For Lease', rentBasis: 'mo', rentMo: 2000, lat: 41.870624, lon: -87.6265356, geoFor: '40 E 9th St, Chicago, IL 60605' },
    { id: 'xdivmc2i', address: '718 S Wells St, Chicago, IL 60607', type: 'Multifamily', sf: 530, rentPsf: 45.1245, leaseType: 'Modified Gross', include: true, subtype: 'Studio / 1 Bath', status: 'For Lease', rentBasis: 'mo', rentMo: 1993, lat: 41.8731146, lon: -87.6337069, geoFor: '718 S Wells St, Chicago, IL 60607' },
    { id: 'gu7tsear', address: '1220 S Michigan Ave, Chicago, IL 60605', type: 'Multifamily', sf: 567, rentPsf: 42.5185, leaseType: 'Modified Gross', include: true, subtype: 'Studio / 1 Bath', status: 'For Lease', rentBasis: 'mo', rentMo: 2009, lat: 41.8669897, lon: -87.6241631, geoFor: '1220 S Michigan Ave, Chicago, IL 60605' },
    { id: '4ptxzsob', address: '1326 S Michigan Ave, Chicago, IL 60605', type: 'Multifamily', sf: 1777, rentPsf: 47.2639, leaseType: 'Modified Gross', include: true, subtype: '3 Bed / 2 Bath', status: 'For Lease', rentBasis: 'mo', rentMo: 6999, lat: 41.8649392, lon: -87.6245813, geoFor: '1326 S Michigan Ave, Chicago, IL 60605' },
    { id: 'xp2y5354', address: '1000 S Clark St, Chicago, IL 60605', type: 'Multifamily', sf: 1910, rentPsf: 35.4346, leaseType: 'Modified Gross', include: true, subtype: '3 Bed / 2.5 Bath', status: 'For Lease', rentBasis: 'mo', rentMo: 5640, lat: 41.8695478, lon: -87.6313681, geoFor: '1000 S Clark St, Chicago, IL 60605' },
    { id: 'no0saymk', address: '1115 S Plymouth Ct, Chicago, IL 60605', type: 'Multifamily', sf: 1750, rentPsf: 29.1429, leaseType: 'Modified Gross', include: true, status: 'For Lease', subtype: '3 Bed / 3 Bath', rentBasis: 'mo', rentMo: 4250, lat: 41.8696911, lon: -87.628324, geoFor: '1115 S Plymouth Ct, Chicago, IL 60605' },
    { id: 'uq86tp0y', address: '611 S Wells St, Chicago, IL 60610', type: 'Multifamily', sf: 2000, rentPsf: 28.8, leaseType: 'Modified Gross', include: true, subtype: '3 Bed / 3 Bath', status: 'For Lease', rentBasis: 'mo', rentMo: 4800, lat: 41.8740676, lon: -87.6333315, geoFor: '611 S Wells St, Chicago, IL 60610' },
    { id: '2a8u26vt', address: '100 E 14th St, Chicago, IL 60605', type: 'Multifamily', sf: 1667, rentPsf: 35.9928, leaseType: 'Modified Gross', include: true, subtype: '3 Bed / 2 Bath', status: 'For Lease', rentBasis: 'mo', rentMo: 5000, lat: 41.8644853, lon: -87.6236875, geoFor: '100 E 14th St, Chicago, IL 60605' },
    { id: 'ws9r47wv', address: '910 W Huron St, Chicago, IL 60642', type: 'Multifamily', sf: 3099, rentPsf: 36.4956, leaseType: 'Modified Gross', include: true, status: 'For Lease', subtype: '3 Bed / 2 Bath', rentBasis: 'mo', rentMo: 9425, lat: 41.8951325, lon: -87.6505373, geoFor: '910 W Huron St, Chicago, IL 60642' },
    { id: 'eyvox030', address: '305 S Racine Ave, Chicago, IL 60607', type: 'Multifamily', sf: 3157, rentPsf: 38.0108, leaseType: 'Modified Gross', include: true, subtype: '4 Bed / 3 Bath', status: 'For Lease', rentBasis: 'mo', rentMo: 10000, lat: 41.8774184, lon: -87.6566181, geoFor: '305 S Racine Ave, Chicago, IL 60607' },
    { id: 'yr7wmtz3', address: '505 W Elm St, Chicago, IL 60610', type: 'Multifamily', sf: 3000, rentPsf: 32, leaseType: 'Modified Gross', include: true, subtype: '4 Bed / 3 Bath', status: 'For Lease', rentBasis: 'mo', rentMo: 8000, lat: 41.9025216, lon: -87.6414572, geoFor: '505 W Elm St, Chicago, IL 60610' },
    { id: 'mu9h6apz', address: '717 S Clark St, Chicago, IL 60605', type: 'Multifamily', sf: 2053, rentPsf: 40.6118, leaseType: 'Modified Gross', include: true, subtype: '3 Bed / 3 Bath', rentBasis: 'mo', rentMo: 6948, status: 'For Lease', lat: 41.8731589, lon: -87.6303162, geoFor: '717 S Clark St, Chicago, IL 60605' },
  ],
  uses: [
    { id: '1exb3jnf', label: 'Lien Takeout', amount: 0 },
    { id: 'j089lp9x', label: 'Closing Costs', amount: 0 },
    { id: 'etir1h1o', label: 'Renovation / CapEx', amount: 260000 },
  ],
  current: { grossRent: 0, reimbursements: 0, otherIncome: 0, vacancyPct: 5, otherLossPct: 0, taxes: 100000, insurance: 19851, utilities: 5600, repairs: 8750, suppliesMaterials: 0, turnover: 0, contractServices: 3500, payroll: 0, marketing: 3000, ga: 2000, legalFees: 0, otherExpenses: 3500, mgmtFeePct: 3, reserves: 10000 },
  proforma: { grossRent: 0, reimbursements: 0, otherIncome: 0, vacancyPct: 5, otherLossPct: 0, taxes: 100000, insurance: 19851.19, utilities: 5600, repairs: 8750, suppliesMaterials: 0, turnover: 0, contractServices: 3500, payroll: 0, marketing: 3000, ga: 2000, legalFees: 0, otherExpenses: 3500, mgmtFeePct: 3, reserves: 10000 },
  capRateCurrent: 7,
  capRateProforma: 7,
  valueBasis: 'current',
  manualValue: 3180000,
  ltv: 70,
  seniorDebt: 0,
  seniorRate: 0,
  rate: 12,
  termMonths: 12,
  interestOnly: true,
  amortYears: 30,
  dayCount: 'Actual/360',
  originationPct: 1.5,
  exitPct: 0,
  interestReserveMonths: 0,
  pnlNotes: [
    { id: 'eds4cmvh', author: 'Eric Thomas', body: "As per the executive summary or their lender package, they're quoting that the seller has received word from the assessor / county, that when the deal goes through at $3M - the combined tax liability will decrease to $55K (?) at the new assessed value. Materially impacts the deal if that's true, but for now I'm underwriting at a slight increase in property taxes to be conservative.", created_at: '2026-09-29T15:45:27.764Z' },
    { id: '3puikri0', author: 'Eric Thomas', body: 'Following up on that, per the county records I pulled (in the data room) from Cook County - they are assessing the market value of this building at $4.699M', created_at: '2026-09-29T15:50:18.447Z' },
    { id: 'yc3zli2h', author: 'Charlie Thomas', body: "LOI Terms are set in the Valuation and Underwriting Tab  $2.4M loan, 6 Month interest reserve, $260k Renovation and capex budget (more than they're asking for) 12% rate 1.5% fees.", created_at: '2026-09-29T22:47:16.993Z' },
  ],
  submarkets: [],
}

export const PALMARA_TERM_SHEET: TermSheetData = {
  version: 1,
  values: {
    letterheadLine1: 'P.O. Box 393', letterheadLine2: 'Farmington, NM 87499', date: '2026-09-29', responseDate: '2026-10-06',
    addresseeName: 'Oliver Jones', addressLine1: '', addressLine2: '', salutationName: 'Oliver Jones',
    borrower: 'Palmara Capital Partners LLC', borrowerEntity: '', propertyAddress: '751 & 755 S Clark St, Chicago, Illinois', propertyName: '', propertyDescription: '',
    loanAmount: '2400000', allocation: '(i) $260,000 for renovation', useOfProceeds: '(i) Acquisition\n(ii) Renovation',
    termMonths: '18', extCount: '1', extMonths: '6', extFeePct: '1', ratePct: '12', dayCount: '365/360', exampleMonth: 'October', minInterestMonths: '9',
    originationPct: '1.5', exitPct: '0', noteHolder: '', noteHolderShort: '', pledgePct: '100', holdbackAmount: '260000', advanceAmount: '15000',
    titleEndorsements: '', priorOwners: '', juniorLienholder: '', coopDate: '', coopOtherParties: '', maxLtvPct: '65', govState: 'Illinois', venueCounty: '',
    bankruptcyCaseNo: '', titleCommitmentRef: '', reportDays: '15', lenderSignatory: 'Charlie Thomas', borrowerSignatory: 'Oliver Jones', borrowerTitle: 'Authorized Signatory',
  },
  guarantors: ['Michael Rickets', 'Bennett Hayes'],
  includeExtension: true,
  includeHoldback: true,
}
export const PALMARA_TS_SAVED = { updated_at: '2026-09-29T23:03:10.544Z', updated_by: 'Devin Hunter' }

// Comments and deal chat, in the order they were posted (the demo keeps one comment thread per deal).
const c = (id: string, author: string, body: string, at: string): Comment => ({ id: `pal-${id}`, deal_id: PALMARA_ID, author, body, at })
export const PALMARA_COMMENTS: Comment[] = [
  c('ch1', 'Eric Thomas', "For rent comps on the studios - this building actually rocks: https://www.apartments.com/imprint-chicago-il/6xy6c5v/, it's 717 S Clark St - around $4 / SF", '2026-09-29T15:38:34.198Z'),
  c('ch2', 'Eric Thomas', "We've received one back of the napkin valuation at $3.8M with the units leased and a very small cosmetic uplift - waiting for the M&M MF/MU Chicago team to get us there valuation, been playing phone tag with the guy.  At my UW, with units rehabbed (in the pro-forma rent roll), 5% vacancy, 3% mgmt fee, and 40% expenses against EGI, at a 7% cap - we're looking around $3.75M.", '2026-09-29T16:09:08.428Z'),
  c('ch3', 'Eric Thomas', "The underwriting factors in an $100k property tax bill - which is an increase from the $97k 2025 tax bill - borrowers have quoted the $3M purchase price, will trigger a reassessment and bring that tax bill down to around $55k. If that's true, we're looking closer to a $4.4M valuation at a 7% cap.", '2026-09-29T16:10:29.691Z'),
  c('cm1', 'Eric Thomas', "BOV opinion from M&M: Chicago as a whole is doing great, they're underbuilt, starting to build more units - rental market is great, no shortage of equity and debt that's available in the market. N Side and W Loop are the best markets, S Loop / Printer's Row  have unique zoning such as (DX-12), struggling", '2026-09-29T19:13:55.323Z'),
  c('cm2', 'Eric Thomas', '1323 S Michigan / $258 / SF - does not include the retail anchor', '2026-09-29T19:14:28.572Z'),
  c('cm3', 'Eric Thomas', "Mid 2's for rent on this product type", '2026-09-29T19:14:57.584Z'),
  c('cm4', 'Eric Thomas', 'M&M has verified that the $3M is a viable tax decrease - and the $3.5M - $3.75M holds at the $100k tax, but well over $4.4M at the $55k amount', '2026-09-29T19:26:56.970Z'),
  c('cm5', 'Eric Thomas', 'DX-12 pivot is not very viable', '2026-09-29T19:27:14.275Z'),
  c('ch4', 'Eric Thomas', 'Pull more comps on the penthouse units', '2026-09-29T20:11:13.643Z'),
  c('ch5', 'Eric Thomas', '3 or 4 floor walkups that are larger / 3 BD / 2 - 3 BA', '2026-09-29T20:11:45.529Z'),
  c('ch6', 'Eric Thomas', '20% Premium for private balcony / rooftop', '2026-09-29T20:12:08.368Z'),
]

export const PALMARA_TASKS: Task[] = [
  { id: 'pal-t1', title: 'Term Sheet', deal_id: PALMARA_ID, assignee: 'Devin Hunter', due: null, status: 'Done', created_at: '2026-09-29T22:41:07.780Z' },
]

const h = (n: number, from: StageChange['from'], to: StageChange['to'], at: string): StageChange => ({ id: `pal-h${n}`, deal_id: PALMARA_ID, from, to, by: 'Eric Thomas', at })
export const PALMARA_HISTORY: StageChange[] = [
  h(0, null, 'Intake', '2026-09-29T14:12:11.435Z'),
  h(1, 'Intake', 'Qualified', '2026-09-29T14:12:14.927Z'),
  h(2, 'Qualified', 'Submitted', '2026-09-30T18:18:31.611Z'),
  h(3, 'Submitted', 'Lost', '2026-12-02T20:28:42.942Z'), // "Chose a more competitive offer with Dominion"
  h(4, 'Lost', 'Submitted', '2026-12-17T18:42:27.693Z'),
]
