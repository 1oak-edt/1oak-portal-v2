// Form D filings: real estate sponsors, funds and lenders that just told the SEC they are raising private money,
// found every Monday by jobs/form-d. They have capital to place and often no origination team.
// One sponsor often files several at once (one per deal entity), so filings that share a phone number show as one card.
import { useState } from 'react'
import { ArrowUpRight, ChevronDown, ExternalLink, Filter, Landmark, Phone, Target, UserPlus, Users, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge, Btn, Card, Empty } from '@/ui'
import type { FormDFiling, Prospect, SignalStatus } from './data'
import { displayName } from './outreach'
import { AddSignalModal } from './signals'
import { useAdmin } from './store'

const usd = (n: number) => (n >= 1e9 ? `$${(n / 1e9).toFixed(1)}B` : n >= 1e6 ? `$${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M` : n >= 1e3 ? `$${Math.round(n / 1e3)}K` : `$${n}`)
const phoneFmt = (p: string) => (p.length === 10 ? `(${p.slice(0, 3)}) ${p.slice(3, 6)}-${p.slice(6)}` : p)
const place = (f: { city: string; state: string }) => [f.city, f.state].filter(Boolean).join(', ')
const day = (iso: string) => (iso ? new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '')
// Still taking money: an open-ended raise, or less sold than offered
const raising = (f: FormDFiling) => f.offering === null || f.sold < f.offering

type Group = { key: string; lead: FormDFiling; filings: FormDFiling[]; status: SignalStatus; offering: number; openEnded: boolean; sold: number; investors: number }
function groupFilings(list: FormDFiling[]): Group[] {
  const by = new Map<string, FormDFiling[]>()
  for (const f of list) { const k = f.phone.length === 10 ? f.phone : f.id; by.set(k, [...(by.get(k) ?? []), f]) }
  return [...by.entries()].map(([key, filings]) => {
    // the biggest raise leads the card
    const lead = [...filings].sort((x, y) => (y.offering ?? y.sold) - (x.offering ?? x.sold))[0]
    const status: SignalStatus = filings.some((f) => f.status === 'New') ? 'New' : filings.some((f) => f.status === 'Added') ? 'Added' : 'Dismissed'
    return { key, lead, filings, status, offering: filings.reduce((n, f) => n + (f.offering ?? 0), 0), openEnded: filings.some((f) => f.offering === null), sold: filings.reduce((n, f) => n + f.sold, 0), investors: filings.reduce((n, f) => n + f.investors, 0) }
  })
}
// Sponsors waiting for a decision (the number on the tab)
export const openFormDCount = (list: FormDFiling[]) => groupFilings(list.filter((f) => f.status !== 'Screened')).filter((g) => g.status === 'New').length

function raiseLine(g: Group) {
  const target = g.openEnded ? (g.offering ? `${usd(g.offering)}+ (open-ended)` : 'an open-ended amount') : usd(g.offering)
  return `Raising ${target} · ${g.sold ? `${usd(g.sold)} sold so far` : 'nothing sold yet'}${g.investors ? ` · ${g.investors} investor${g.investors === 1 ? '' : 's'}` : ''}`
}

function FilingCard({ g, match, onOpenProspect }: { g: Group; match: Prospect | null; onOpenProspect: (id: string) => void }) {
  const a = useAdmin()
  const [adding, setAdding] = useState(false)
  const [more, setMore] = useState(false)
  const f = g.lead, ids = g.filings.map((x) => x.id), many = g.filings.length > 1
  const added = g.filings.find((x) => x.prospectId)?.prospectId ?? null
  const names = f.people.map((p) => p.name)
  const still = g.filings.some(raising)
  return (
    <Card className={cn('flex flex-col p-4', match && 'border-primary/70 bg-gradient-to-br from-primary/15 via-primary/[0.04] to-card shadow-[0_0_0_1px_rgba(227,175,53,0.25)]')}>
      {match && <p className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary"><Target className="size-4" />Already in your prospects, and raising now</p>}
      <div className="flex items-start gap-3">
        <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-lg', match ? 'bg-primary text-primary-foreground' : 'bg-primary/10 text-primary')}><Landmark className="size-4" /></span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold leading-snug">{f.company}{many && <span className="font-normal text-muted-foreground"> and {g.filings.length - 1} more</span>}</p>
          <p className="text-sm">{raiseLine(g)}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{[place(f), f.type, f.industry, f.fundType, `filed ${day(f.filedAt)}`].filter(Boolean).join(' · ')}</p>
        </div>
        {g.status !== 'New' ? <Badge tone={g.status === 'Added' ? 'green' : 'muted'}>{g.status === 'Added' ? 'In Prospects' : 'Dismissed'}</Badge> : <Badge tone={still ? 'gold' : 'muted'}>{still ? 'Still raising' : 'Fully raised'}</Badge>}
      </div>
      <dl className="mt-3 space-y-1 text-xs">
        {names.length > 0 && <div className="flex gap-2"><dt className="flex shrink-0 items-center gap-1 text-muted-foreground"><Users className="size-3.5" />Named</dt><dd className="min-w-0">{names.join(', ')}</dd></div>}
        {f.phone && <div className="flex gap-2"><dt className="flex shrink-0 items-center gap-1 text-muted-foreground"><Phone className="size-3.5" />Phone</dt><dd><a href={`tel:${f.phone}`} className="hover:underline">{phoneFmt(f.phone)}</a></dd></div>}
      </dl>
      {many && (
        <div className="mt-3">
          <button onClick={() => setMore(!more)} aria-expanded={more} className="flex items-center gap-1 text-xs text-primary hover:underline">{g.filings.length} filings from this sponsor<ChevronDown className={cn('size-3.5 transition-transform', more && 'rotate-180')} /></button>
          {more && (
            <ul className="mt-2 divide-y rounded-md border text-xs">
              {g.filings.map((x) => (
                <li key={x.id} className="flex items-center gap-2 px-3 py-1.5">
                  <span className="min-w-0 flex-1 truncate">{x.company}</span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">{x.offering === null ? 'Open-ended' : usd(x.offering)}{x.sold ? `, ${usd(x.sold)} sold` : ''}</span>
                  {x.url && <a href={x.url} target="_blank" rel="noreferrer" aria-label={`View the filing for ${x.company}`} className="shrink-0 text-muted-foreground hover:text-foreground"><ExternalLink className="size-3.5" /></a>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {match && (
        <p className="mt-3 rounded-md border border-primary/30 bg-background/60 px-3 py-2 text-xs">
          <span className="text-muted-foreground">Your prospect: </span><span className="font-medium">{displayName(match)}</span>
          <span className="text-muted-foreground"> · {match.status}{match.assignee ? ` · ${match.assignee}` : ' · unassigned'}{match.touches.length ? ` · ${match.touches.length} reachouts` : ' · not contacted yet'}</span>
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-3">
        {match ? <Btn size="sm" variant="primary" onClick={() => onOpenProspect(match.id)}>Open prospect</Btn>
          : g.status === 'Added' && added ? <Btn size="sm" onClick={() => onOpenProspect(added)}>Open prospect</Btn>
          : g.status === 'New' ? <Btn size="sm" variant="primary" onClick={() => setAdding(true)}><UserPlus />Add to prospects</Btn> : null}
        {f.url && <a href={f.url} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-[13px] font-medium transition-colors hover:bg-accent">View filing<ExternalLink className="size-3.5" /></a>}
        {g.status === 'New' && <Btn size="sm" variant="ghost" className="ml-auto" onClick={() => void a.setFormDStatus(ids, 'Dismissed')}><X />Dismiss</Btn>}
        {g.status === 'Dismissed' && <Btn size="sm" variant="ghost" className="ml-auto" onClick={() => void a.setFormDStatus(ids, 'New')}>Restore</Btn>}
      </div>
      {adding && (
        <AddSignalModal
          seed={{
            company: f.company, type: f.type, state: f.state, contact: f.people[0]?.name ?? '', phone: phoneFmt(f.phone),
            note: `${many ? `Filed ${g.filings.length} Form Ds` : 'Filed a Form D'} with the SEC on ${f.filedAt}. ${raiseLine(g)}.${names.length ? ` Named on the filing: ${names.join(', ')}.` : ''}`,
            intro: <>From the SEC filing: <span className="font-medium text-foreground">{raiseLine(g).toLowerCase()}</span>. The filer is often a single-deal entity, so change the company to the sponsor behind it if you know it, and fill in what the filing doesn't say.</>,
          }}
          add={(fields) => a.addFormDAsProspect(ids, fields)} onClose={() => setAdding(false)} onAdded={onOpenProspect}
        />
      )}
    </Card>
  )
}

export function FormDList({ onOpenProspect }: { onOpenProspect: (id: string) => void }) {
  const a = useAdmin()
  const [show, setShow] = useState<'open' | 'all'>('open')
  const [type, setType] = useState('All')
  const [state, setState] = useState('All')
  const [raise, setRaise] = useState<'any' | 'raising'>('any')
  const [showScreened, setShowScreened] = useState(false)
  const byId = new Map(a.prospects.map((p) => [p.id, p]))
  const matchOf = (g: Group) => g.filings.map((f) => (f.matchedProspectId ? byId.get(f.matchedProspectId) : undefined)).find(Boolean) ?? null
  const live = a.formD.filter((f) => f.status !== 'Screened')
  const screened = a.formD.filter((f) => f.status === 'Screened')
  const groups = groupFilings(live)
    .filter((g) => show === 'all' || g.status === 'New')
    .filter((g) => type === 'All' || g.lead.type === type)
    .filter((g) => state === 'All' || g.lead.state === state)
    .filter((g) => raise === 'any' || g.filings.some(raising))
  const fits = groups.filter((g) => matchOf(g))
  const others = groups.filter((g) => !matchOf(g))
  const types = [...new Set(live.map((f) => f.type).filter(Boolean))].sort()
  const states = [...new Set(live.map((f) => f.state).filter(Boolean))].sort()
  const run = a.formDRun
  const sel = 'h-9 rounded-md border border-input bg-background px-3 text-sm'
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <p className="mr-auto min-w-64 flex-1 text-sm text-muted-foreground">
          Real estate sponsors, funds and lenders that just filed a Form D with the SEC to raise private money, found every Monday. They have capital to place and a clock running.
          {run ? ` Last updated ${new Date(run.lastRun).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}: ${run.returned.toLocaleString()} filings read, ${run.kept} real estate filers kept, ${run.matched} already in your prospects${run.screened ? `, ${run.screened} screened out` : ''}.` : ' The first weekly run hasn\'t happened yet.'}
        </p>
        <select aria-label="Type" value={type} onChange={(e) => setType(e.target.value)} className={sel}><option value="All">All types</option>{types.map((t) => <option key={t}>{t}</option>)}</select>
        <select aria-label="State" value={state} onChange={(e) => setState(e.target.value)} className={sel}><option value="All">All states</option>{states.map((t) => <option key={t}>{t}</option>)}</select>
        <select aria-label="Raise" value={raise} onChange={(e) => setRaise(e.target.value as typeof raise)} className={sel}><option value="any">Any raise</option><option value="raising">Still raising</option></select>
        <select aria-label="Which filings" value={show} onChange={(e) => setShow(e.target.value as typeof show)} className={sel}><option value="open">New</option><option value="all">All, including added and dismissed</option></select>
      </div>
      {fits.length > 0 && (
        <section className="mb-6">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold"><Target className="size-4 text-primary" />In your prospects <span className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground">{fits.length}</span><span className="font-normal text-muted-foreground">Prospects you already have, now raising money. Reach out first.</span></h3>
          <div className="grid gap-3 lg:grid-cols-2">{fits.map((g) => <FilingCard key={g.key} g={g} match={matchOf(g)} onOpenProspect={onOpenProspect} />)}</div>
        </section>
      )}
      {others.length ? (
        <section>
          {fits.length > 0 && <h3 className="mb-3 text-sm font-semibold">New filers</h3>}
          <div className="grid gap-3 lg:grid-cols-2">{others.map((g) => <FilingCard key={g.key} g={g} match={null} onOpenProspect={onOpenProspect} />)}</div>
        </section>
      ) : !fits.length && <Empty>{live.length ? 'No Form D filings match these filters.' : 'No Form D filings yet. They arrive every Monday once the weekly job has run.'}</Empty>}

      {/* Real estate filers the job set aside, with the reason */}
      {screened.length > 0 && (
        <section className="mt-8">
          <button onClick={() => setShowScreened(!showScreened)} aria-expanded={showScreened} className="flex w-full items-center gap-2 rounded-lg border bg-card px-4 py-3 text-left text-sm transition-colors hover:bg-accent">
            <Filter className="size-4 text-muted-foreground" />
            <span className="font-medium">Screened out</span>
            <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-muted-foreground">{screened.length}</span>
            <span className="hidden text-muted-foreground sm:inline">Real estate filers that look too institutional. Promote any that deserve a look.</span>
            <ChevronDown className={cn('ml-auto size-4 text-muted-foreground transition-transform', showScreened && 'rotate-180')} />
          </button>
          {showScreened && (
            <Card className="mt-2 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-sm">
                  <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="px-4 py-2.5 font-medium">Filer</th><th className="px-3 py-2.5 font-medium">Where</th><th className="px-3 py-2.5 font-medium">Why it was screened out</th><th className="w-56" /></tr></thead>
                  <tbody className="divide-y">
                    {[...screened].sort((x, y) => x.screenReason.localeCompare(y.screenReason) || x.company.localeCompare(y.company)).map((f) => (
                      <tr key={f.id} className="hover:bg-accent/40">
                        <td className="px-4 py-2.5"><span className="block font-medium">{f.company}</span><span className="block text-xs text-muted-foreground">{f.offering === null ? 'Open-ended raise' : `Raising ${usd(f.offering)}`}</span></td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-xs text-muted-foreground">{place(f) || '—'}</td>
                        <td className="px-3 py-2.5 text-xs text-muted-foreground">{f.screenReason || 'Filtered out'}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right">
                          {f.url && <a href={f.url} target="_blank" rel="noreferrer" className="mr-1 inline-flex h-8 items-center gap-1 rounded-md px-2 text-[13px] text-muted-foreground hover:bg-accent hover:text-foreground">Filing<ExternalLink className="size-3.5" /></a>}
                          <Btn size="sm" onClick={() => { void a.setFormDStatus([f.id], 'New'); a.notify(`${f.company} moved into Form D filings`) }}><ArrowUpRight />Move to filings</Btn>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </section>
      )}
    </>
  )
}
