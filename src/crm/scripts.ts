// The 1Oak capital-raising script bank, built into the Template bank (same structure as the REcap+ script bank).
// These are read-only; the team's own scripts can start as a copy of any of these.
// {{Tokens}} are filled in from a prospect when a script is opened from that prospect's record.

export const SCRIPT_CHANNELS = ['Website form', 'Office call', 'Cold email', 'LinkedIn', 'Playbook', 'Internal phrases'] as const
// Internal phrases are short sayings: the phrase is the title and its meaning is the body
export const PHRASES: ScriptChannel = 'Internal phrases'
export type ScriptChannel = (typeof SCRIPT_CHANNELS)[number]
export const SCRIPT_TONES = ['Professional', 'Consultative', 'Direct', 'Jovial', 'Peer-to-peer', 'Executive brief'] as const
export const SCRIPT_AUDIENCES = ['Any audience', 'Family offices', 'Syndicates', 'Private investors', 'Private money lenders', 'Debt funds'] as const

export type Script = { id: string; channel: ScriptChannel; title: string; tone: string; audience: string; body: string; builtIn: boolean; by?: string; at?: string }

export const CHANNEL_GUIDE: Record<ScriptChannel, string> = {
  'Website form': 'Keep it to about 120 words. Name the yield range and the collateral in the first line so it reaches the person who allocates to private credit.',
  'Office call': 'Every call books a 20-minute intro with Eric, Griffin or Richie. Get to the first question inside 45 seconds. Objection handling is in the Playbook.',
  'Cold email': 'Two subject lines to A/B test, a first touch under 120 words, and a short bump on day 3 or 4. Plain text, one link at most, compliance footer on every send.',
  LinkedIn: 'Connection note under 200 characters with no pitch, a message the day they accept, and a follow-up about 7 days later.',
  Playbook: 'Reference for every channel: audiences, proof points, terms, tone and objection handling.',
  'Internal phrases': 'The team\'s shorthand and what each one means.',
}

const EMAIL_FOOTER = "1Oak Capital · [physical mailing address] · Not the right person? Reply and I'll update my list. Prefer no more emails? Reply unsubscribe."

const s = (id: string, channel: ScriptChannel, tone: string, audience: string, title: string, body: string): Script => ({ id, channel, tone, audience, title, body: body.trim(), builtIn: true })

export const BUILT_IN_SCRIPTS: Script[] = [
  s('pb-use', 'Playbook', 'Reference', 'Any audience', 'How to use this bank and audience angles', `
Every script drives to one ask: a 20-minute intro to 1Oak's participation program, where a partner co-lends alongside, or solely funds, first-position bridge and construction loans the 1Oak preferred fund passes on.

FAMILY OFFICES
Care about: capital preservation, current income, discretion
Lead with: first-lien, sub-70% LTV, monthly distributions, a portal with a live mirror of their positions

PRIVATE INVESTORS
Care about: yield without running a lending business
Lead with: $100K minimums, 10% to 11% pass-through coupons, 1Oak handles servicing, draws and workouts

SYNDICATES AND FUNDS
Care about: deployable volume and reporting their LPs can read
Lead with: a steady opportunity stream, deal memos, monthly statements by position

PROOF POINTS
1Oak has never taken a principal loss on a first-lien bridge loan. [Confirm current figures before using.]`),
  s('pb-obj', 'Playbook', 'Reference', 'Any audience', 'Objection handling', `
"We only do equity."
Understood. Most of our partners use this as the income sleeve next to their equity book: shorter duration, first lien, monthly cash.

"What happens if a borrower defaults?"
1Oak services and enforces. Default interest and extension fees flow through pro rata. You see every step in the partner portal.

"What's your cut?"
A one-time processing fee on each funding and a servicing spread between the note rate and your coupon. Both are on your statement line by line.`),
  s('web-1', 'Website form', 'Professional', 'Family offices', 'First-lien income for the family office', `
Subject: First-lien CRE income, {{Market}}

Hello {{Firm}} team,

I'm {{RepName}} with 1Oak Capital. We originate first-position bridge and construction loans at 55% to 70% LTV and invite a small group of family offices to participate alongside our fund, at 10% to 11% paid monthly.

Partners pick the loans they want from a private opportunity stream and see every payment, draw and statement in their own portal.

Could you point me to whoever allocates to private credit?

{{RepName}} · {{RepPhone}} · 1oaklending.com`),
  s('call-1', 'Office call', 'Consultative', 'Private investors', 'Intro call for a private investor', `
Hi {{FirstName}}, {{RepName}} with 1Oak Capital. Do you have a minute?

We make short-term first-lien loans on commercial real estate, and we let a handful of private investors participate in specific loans, starting at $100K. Coupons run 10% to 11%, paid monthly.

QUESTION
Do you hold any private credit today, or is it mostly equity and public markets?

VOICEMAIL
{{FirstName}}, {{RepName}} with 1Oak. We have a first-lien loan in {{Market}} that fits what you've told others you like. Call me at {{RepPhone}}.`),
  s('email-1', 'Cold email', 'Direct', 'Syndicates', 'Deployable private credit for a syndicate', `
SUBJECT A
Senior debt your LPs can read
SUBJECT B
{{Firm}} x 1Oak: participation program

{{FirstName}},

1Oak originates $5M to $15M first-lien bridge loans and offers pieces of them to syndicates that want current income. You choose the loans; we service them; your LPs get monthly statements by position.

Open to a 20-minute intro next week?

{{Signature}}

BUMP (day 4)
{{FirstName}}, bumping this. We have two loans in escrow now if a live example helps.

${EMAIL_FOOTER}`),
  s('li-1', 'LinkedIn', 'Peer-to-peer', 'Debt funds', 'Connection note for a debt fund', `
CONNECTION NOTE
{{FirstName}}, I run capital markets at 1Oak (CRE bridge lending). Always good to know others in private credit.

DAY THEY ACCEPT
Thanks for connecting. We place participations in first-lien loans the fund passes on. If {{Firm}} buys senior pieces, happy to send the current stream.`),
  s('ph-1', 'Internal phrases', 'Reference', 'Any audience', 'Put them in the stream', 'Share a deal to a partner\'s opportunity stream from the Capital Stack tab, so they can indicate an amount from their portal.'),
  s('ph-2', 'Internal phrases', 'Reference', 'Any audience', 'Soft circle', 'An indication: a partner has put an amount against a deal but has not signed the participation agreement.'),
]
