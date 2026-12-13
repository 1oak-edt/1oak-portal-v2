// Turns the free-text values found in prospect research sheets into the few simple values the Prospecting tab uses.
import { ASSET_TAGS, PROSPECT_TYPES, type Fit } from './data'

const STATES: Record<string, string> = { alabama: 'AL', alaska: 'AK', arizona: 'AZ', arkansas: 'AR', california: 'CA', colorado: 'CO', connecticut: 'CT', delaware: 'DE', florida: 'FL', georgia: 'GA', hawaii: 'HI', idaho: 'ID', illinois: 'IL', indiana: 'IN', iowa: 'IA', kansas: 'KS', kentucky: 'KY', louisiana: 'LA', maine: 'ME', maryland: 'MD', massachusetts: 'MA', michigan: 'MI', minnesota: 'MN', mississippi: 'MS', missouri: 'MO', montana: 'MT', nebraska: 'NE', nevada: 'NV', 'new hampshire': 'NH', 'new jersey': 'NJ', 'new mexico': 'NM', 'new york': 'NY', 'north carolina': 'NC', 'north dakota': 'ND', ohio: 'OH', oklahoma: 'OK', oregon: 'OR', pennsylvania: 'PA', 'rhode island': 'RI', 'south carolina': 'SC', 'south dakota': 'SD', tennessee: 'TN', texas: 'TX', utah: 'UT', vermont: 'VT', virginia: 'VA', washington: 'WA', 'west virginia': 'WV', wisconsin: 'WI', wyoming: 'WY', 'district of columbia': 'DC' }
const CODES = new Set(Object.values(STATES))
const BY_LENGTH = Object.keys(STATES).sort((x, y) => y.length - x.length)

const clean = (v: string) => v.replace(/[ʻ]/g, '').replace(/\s+/g, ' ').trim()

// Two-letter state, or '' when the text doesn't establish one
export function normState(text: string): string {
  const t = clean(text)
  const low = t.toLowerCase()
  if (!t || /unconfirmed|not established|unresolved/.test(low)) return ''
  if (CODES.has(t.toUpperCase())) return t.toUpperCase()
  const code = t.match(/(?:,|\s)\s*([A-Z]{2})\b(?!.*\b[A-Z]{2}\b)/)?.[1]
  if (code && CODES.has(code)) return code
  if (/south florida/.test(low)) return 'FL'
  if (/southern california/.test(low)) return 'CA'
  const name = BY_LENGTH.find((n) => new RegExp(`\\b${n}\\b`).test(low))
  return name ? STATES[name] : ''
}

// One of the prospect types, or '' when the text gives nothing to go on
export function normType(text: string): string {
  const low = clean(text).toLowerCase()
  if (!low) return ''
  const exact = PROSPECT_TYPES.find((t) => t.toLowerCase() === low)
  if (exact) return exact
  if (/property manag/.test(low)) return 'Property management'
  if (/lend|loan|debt|credit|mortgage/.test(low)) return 'Private money lender'
  if (/family[ -](office|investment|owned|real estate|holding)|single-family office|multi-family office/.test(low)) return 'Family office'
  if (/syndicat|crowdfund/.test(low) || (/sponsor/.test(low) && !/principal investor/.test(low))) return 'Syndicate'
  if (/renewable|solar|wind\b/.test(low)) return 'Renewable energy developer'
  if (/oil|petroleum|\bgas\b|exploration|drilling/.test(low)) return 'Oil and gas operator'
  if (/mineral|royalt/.test(low)) return 'Mineral rights investor'
  if (/(we buy (houses|homes)|house ?buyers|home ?buyers|homebuying|cash (home|house|offer)|sell (your|my) (house|home)|wholesal|fix (and|&|n) flip)/.test(low)) return 'Local cash home buyer / investor'
  if (/home ?build|home developer|builder|homes\b/.test(low)) return 'Home developer'
  if (/\bland\b|acreage/.test(low)) return 'Private land investor'
  return 'Private investor'
}

export function normFit(text: string): Fit {
  const low = clean(text).toLowerCase()
  if (/^low|exclud|overlap|adjacent|do not/.test(low)) return 'Low'
  if (/^high|potential fit|start here/.test(low)) return 'High'
  return 'Medium'
}

const ASSET_RULES: [string, RegExp][] = [
  ['Multifamily', /multi-?family(?! office)/], ['SFR', /\bsfr\b|single-family rental|\bbtr\b|build-to-rent|short-term rental/], ['Land', /\bland\b|development/],
  ['Industrial', /industrial|flex/], ['Retail', /retail/], ['Office', /\boffice\b/], ['Hospitality', /hospitality|hotel/],
  ['Self storage', /self[- ]?storage/], ['Mixed-use', /mixed-use/], ['Other CRE', /other cre/],
  ['Mineral rights', /mineral|royalt/], ['Oil and gas', /oil and gas|\boil\b|leasehold|working interest/], ['Real estate loans', /loan|lending|bridge/], ['Renewable energy', /solar|renewable|wind\b/],
]
export function normAssets(text: string): string[] {
  const low = clean(text).toLowerCase()
  if (!low || /unconfirmed|requires confirmation/.test(low)) return []
  const tags = ASSET_RULES.filter(([, rx]) => rx.test(low)).map(([t]) => t)
  if (!tags.length && /\bcre\b|commercial/.test(low)) tags.push('Other CRE')
  return ASSET_TAGS.filter((t) => tags.includes(t))
}

// When a cell holds several emails or phones, the first one is kept
export const normEmail = (text: string) => clean(text).match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/)?.[0].toLowerCase() ?? ''

export function normPhone(text: string): string {
  let d = (clean(text).split(/[;,/]|\bor\b/)[0] ?? '').replace(/\D/g, '')
  if (d.length === 11 && d[0] === '1') d = d.slice(1)
  if (d.length !== 10 || d.slice(3, 6) === '555') return ''
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`
}

export const domainOf = (url: string) => url.toLowerCase().match(/^(?:https?:\/\/)?(?:www\.)?([^/:?#\s]+\.[a-z]{2,})/)?.[1] ?? ''
export function normWebsite(text: string): string {
  const d = domainOf(clean(text))
  return d && !d.includes('linkedin.com') ? `https://${d}/` : ''
}
export function normLinkedIn(text: string): string {
  const t = clean(text)
  if (!/linkedin\.com/i.test(t)) return ''
  return /^https?:\/\//i.test(t) ? t : `https://${t.replace(/^\/+/, '')}`
}

export const companyKey = (name: string) => clean(name).toLowerCase().replace(/\b(llc|inc|l\.?p\.?|ltd|co|corp|corporation|company|companies|group|the)\b/g, ' ').replace(/[^a-z0-9]+/g, '')

export function shortNote(text: string, limit = 200): string {
  const t = clean(text).replace(/^[#|•*\- ]+/, '')
  if (t.length <= limit) return t
  const cut = t.slice(0, limit)
  return `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:]$/, '')}…`
}

// 'TX' -> 'Texas' (or the input unchanged when it isn't a state code)
export function stateName(code: string): string {
  const name = Object.keys(STATES).find((n) => STATES[n] === code.toUpperCase())
  return name ? name.replace(/\b\w/g, (c) => c.toUpperCase()) : code
}
