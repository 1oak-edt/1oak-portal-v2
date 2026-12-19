// Hiring signals: companies advertising acquisitions / origination roles, found every Monday by jobs/hiring-signals.
// A company that's already one of our prospects is a perfect fit and is pinned to the top.
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { ArrowUpRight, Briefcase, ChevronDown, ExternalLink, Filter, Star, Target, UserPlus, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge, Btn, Card, Empty, Modal, inputCls, labelCls } from '@/ui'
import { ASSET_TAGS, FITS, PROSPECT_TYPES, STAFF_NAMES, type Fit, type HiringSignal, type Prospect } from './data'
import { normEmail, normLinkedIn, normPhone, normState, normWebsite } from './normalize'
import { ago, displayName, useBanking } from './outreach'
import { useAdmin, type SignalProspectFields } from './store'

const posted = (s: HiringSignal) => (s.postedAt ? ago(s.postedAt) : s.firstSeen ? `found ${ago(s.firstSeen)}` : '')
const place = (s: { city: string; state: string }) => [s.city, s.state].filter(Boolean).join(', ')

export function useUnseenSignals() {
  const a = useAdmin()
  return a.signals.filter((s) => s.status === 'New' && !s.seenBy.includes(a.user))
}

// Small "Hiring now" marker used on prospect rows, banks and records
export function HiringPill({ p, className }: { p: Prospect; className?: string }) {
  if (!p.hiring) return null
  const label = `Hiring now: ${p.hiring.title}${place(p.hiring) ? ` in ${place(p.hiring)}` : ''}`
  return (
    <span title={label} className={cn('inline-flex shrink-0 items-center gap-1 rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary-foreground', className)}>
      <Target className="size-3" />Hiring now
    </span>
  )
}

// Turning a signal into a prospect: the team confirms the type and fills in what the source doesn't say.
// `seed` is what the signal already knows; `add` saves the prospect and returns its id. Also used by Form D filings.
export type ProspectSeed = { company: string; type: string; website?: string; state: string; contact?: string; phone?: string; note: string; intro: ReactNode }
export function AddSignalModal({ seed: s, add, onClose, onAdded }: { seed: ProspectSeed; add: (f: SignalProspectFields) => Promise<string | null>; onClose: () => void; onAdded: (id: string) => void }) {
  const a = useAdmin()
  const [assets, setAssets] = useState<string[]>([])
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const v = (k: string) => String(f.get(k) ?? '').trim()
    if (!v('company')) return setErr('Enter the company name.')
    if (!v('type')) return setErr('Choose a type.')
    const email = v('email'), phone = v('phone'), website = v('website'), linkedin = v('linkedin')
    if (email && !normEmail(email)) return setErr('That email doesn\'t look right. Check it, or leave it blank.')
    if (phone && !normPhone(phone)) return setErr('Enter a 10-digit phone number, or leave it blank.')
    if (website && !normWebsite(website)) return setErr('That website doesn\'t look right, for example acme.com. Check it, or leave it blank.')
    if (linkedin && !normLinkedIn(linkedin)) return setErr('Paste a linkedin.com address, or leave it blank.')
    const fields: SignalProspectFields = {
      company: v('company'), contact: v('contact'), type: v('type'), fit: v('fit') as Fit, market: normState(v('market')) || v('market').toUpperCase(), assets,
      email: normEmail(email), phone: normPhone(phone), website: normWebsite(website), linkedin: normLinkedIn(linkedin), note: v('note'), assignee: v('assignee'),
      flag: v('bank') === 'Priority' || v('bank') === 'Interested' ? (v('bank') as Prospect['flag']) : null,
    }
    setBusy(true)
    const id = await add(fields)
    setBusy(false)
    if (!id) return
    a.notify(`${fields.company} added to Prospects${fields.flag ? `, in the ${fields.flag === 'Priority' ? 'Priority' : 'Shown interest'} bank` : ''}`)
    onAdded(id)
    onClose()
  }
  const field = (name: string, label: string, def = '', ph = '', type = 'text') => (
    <div><label htmlFor={`as-${name}`} className={labelCls}>{label}</label><input id={`as-${name}`} name={name} type={type} defaultValue={def} placeholder={ph} className={inputCls} /></div>
  )
  return (
    <Modal title={`Add ${s.company} to prospects`} onClose={onClose} wide>
      <p className="mb-4 rounded-lg border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">{s.intro}</p>
      <form onSubmit={(e) => void submit(e)} noValidate className="grid gap-5 sm:grid-cols-2">
        {field('company', 'Company', s.company)}
        {field('contact', 'Contact name', s.contact ?? '', 'If you know who to reach')}
        <div>
          <label htmlFor="as-type" className={labelCls}>Type</label>
          <select id="as-type" name="type" defaultValue={(PROSPECT_TYPES as readonly string[]).includes(s.type) ? s.type : ''} className={inputCls}>
            <option value="">Choose a type…</option>{PROSPECT_TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </div>
        <div><label htmlFor="as-fit" className={labelCls}>Fit</label><select id="as-fit" name="fit" defaultValue="High" className={inputCls}>{FITS.map((x) => <option key={x}>{x}</option>)}</select></div>
        {field('website', 'Website', s.website ?? '', 'acme.com')}
        {field('linkedin', 'LinkedIn', '', 'linkedin.com/company/…')}
        {field('email', 'Email', '', 'name@company.com', 'email')}
        {field('phone', 'Phone', s.phone ?? '', '(555) 010-0199', 'tel')}
        {field('market', 'State', s.state, 'TX')}
        <div><label htmlFor="as-assignee" className={labelCls}>Assign to</label><select id="as-assignee" name="assignee" defaultValue={STAFF_NAMES.includes(a.user as never) ? a.user : ''} className={inputCls}><option value="">Unassigned</option>{STAFF_NAMES.map((n) => <option key={n}>{n}</option>)}</select></div>
        <fieldset className="sm:col-span-2">
          <legend className={labelCls}>Asset focus</legend>
          <div className="flex flex-wrap gap-1.5">
            {ASSET_TAGS.map((t) => { const on = assets.includes(t); return <button key={t} type="button" aria-pressed={on} onClick={() => setAssets(on ? assets.filter((x) => x !== t) : [...assets, t])} className={cn('rounded-full border px-2.5 py-1 text-xs transition-colors', on ? 'border-primary bg-primary/15 text-primary' : 'text-muted-foreground hover:text-foreground')}>{t}</button> })}
          </div>
        </fieldset>
        <div className="sm:col-span-2"><label htmlFor="as-note" className={labelCls}>Note</label><textarea id="as-note" name="note" rows={2} defaultValue={s.note} className={cn(inputCls, 'h-auto py-2')} /></div>
        <div className="sm:col-span-2"><label htmlFor="as-bank" className={labelCls}>Put in a bank</label><select id="as-bank" name="bank" defaultValue="Priority" className={inputCls}><option value="Priority">Priority</option><option value="Interested">Shown interest</option><option value="">No bank, just the prospect list</option></select></div>
        {err && <p role="alert" className="text-sm text-red-600 dark:text-red-300 sm:col-span-2">{err}</p>}
        <div className="flex justify-end gap-2 sm:col-span-2"><Btn onClick={onClose}>Cancel</Btn><Btn type="submit" variant="primary" disabled={busy}><UserPlus />{busy ? 'Adding…' : 'Add to prospects'}</Btn></div>
      </form>
    </Modal>
  )
}

function SignalCard({ s, match, onOpenProspect }: { s: HiringSignal; match: Prospect | null; onOpenProspect: (id: string) => void }) {
  const a = useAdmin()
  const bank = useBanking()
  const [adding, setAdding] = useState(false)
  return (
    <Card className={cn('flex flex-col p-4', match && 'border-primary/70 bg-gradient-to-br from-primary/15 via-primary/[0.04] to-card shadow-[0_0_0_1px_rgba(227,175,53,0.25)]')}>
      {match && (
        <p className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary">
          <Target className="size-4" />Perfect fit: already in your prospects, and hiring now
        </p>
      )}
      <div className="flex items-start gap-3">
        <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-lg', match ? 'bg-primary text-primary-foreground' : 'bg-primary/10 text-primary')}><Briefcase className="size-4" /></span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold leading-snug">{s.company}</p>
          <p className="text-sm">{s.title}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{[place(s) || (s.remote ? 'Remote' : ''), s.type, posted(s), s.publisher && `via ${s.publisher}`].filter(Boolean).join(' · ')}</p>
        </div>
        {s.status !== 'New' && <Badge tone={s.status === 'Added' ? 'green' : 'muted'}>{s.status === 'Added' ? 'In Prospects' : 'Dismissed'}</Badge>}
      </div>
      {s.snippet && <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-muted-foreground">{s.snippet}</p>}
      {match && (
        <p className="mt-3 rounded-md border border-primary/30 bg-background/60 px-3 py-2 text-xs">
          <span className="text-muted-foreground">Your prospect: </span><span className="font-medium">{displayName(match)}</span>
          <span className="text-muted-foreground"> · {match.status}{match.assignee ? ` · ${match.assignee}` : ' · unassigned'}{match.touches.length ? ` · ${match.touches.length} reachouts` : ' · not contacted yet'}</span>
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-3">
        {match ? (
          <>
            <Btn size="sm" variant="primary" onClick={() => onOpenProspect(match.id)}>Open prospect</Btn>
            {match.flag !== 'Priority' && match.status !== 'Not a fit' && <Btn size="sm" onClick={() => bank.flag([match.id], 'Priority')}><Star />Move to Priority</Btn>}
          </>
        ) : s.status === 'Added' && s.prospectId ? (
          <Btn size="sm" onClick={() => onOpenProspect(s.prospectId!)}>Open prospect</Btn>
        ) : s.status === 'New' ? (
          <Btn size="sm" variant="primary" onClick={() => setAdding(true)}><UserPlus />Add to prospects</Btn>
        ) : null}
        {s.url && <a href={s.url} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-[13px] font-medium transition-colors hover:bg-accent">View posting<ExternalLink className="size-3.5" /></a>}
        {s.status === 'New' && <Btn size="sm" variant="ghost" className="ml-auto" onClick={() => void a.setSignalStatus(s.id, 'Dismissed')}><X />Dismiss</Btn>}
        {s.status === 'Dismissed' && <Btn size="sm" variant="ghost" className="ml-auto" onClick={() => void a.setSignalStatus(s.id, 'New')}>Restore</Btn>}
      </div>
      {adding && (
        <AddSignalModal
          seed={{
            company: s.company, type: s.type, website: s.website, state: s.state,
            note: `Hiring a ${s.title}${place(s) ? ` in ${place(s)}` : ''}${s.postedAt ? ` (posted ${s.postedAt.slice(0, 10)})` : ''}.`,
            intro: <>From the posting: <span className="font-medium text-foreground">{s.title}</span>{place(s) ? ` in ${place(s)}` : ''}{s.postedAt ? `, posted ${ago(s.postedAt)}` : ''}. Check the details and fill in what the posting doesn't say.</>,
          }}
          add={(f) => a.addSignalAsProspect(s, f)} onClose={() => setAdding(false)} onAdded={onOpenProspect}
        />
      )}
    </Card>
  )
}

export function SignalsList({ onOpenProspect }: { onOpenProspect: (id: string) => void }) {
  const a = useAdmin()
  const [show, setShow] = useState<'open' | 'all'>('open')
  const [type, setType] = useState('All')
  const [showScreened, setShowScreened] = useState(false)
  const byId = new Map(a.prospects.map((p) => [p.id, p]))
  const screened = a.signals.filter((s) => s.status === 'Screened')
  const sameRole = new Set<string>()
  const roleKey = (s: HiringSignal) => `${s.company.toLowerCase().replace(/[^a-z0-9]+/g, '')}|${s.title.toLowerCase().replace(/[^a-z]+/g, ' ').trim()}|${s.state}`
  const list = a.signals
    .filter((s) => { const k = roleKey(s); if (sameRole.has(k)) return false; sameRole.add(k); return true })
    .filter((s) => s.status !== 'Screened')
    .filter((s) => show === 'all' || s.status === 'New' || (s.matchedProspectId && s.status !== 'Dismissed'))
    .filter((s) => type === 'All' || s.type === type)
  const fits = list.filter((s) => s.matchedProspectId && byId.has(s.matchedProspectId))
  const others = list.filter((s) => !(s.matchedProspectId && byId.has(s.matchedProspectId)))
  const types = [...new Set(a.signals.map((s) => s.type).filter(Boolean))].sort()
  // Opening the tab counts as seeing what's on it
  const unseen = list.filter((s) => !s.seenBy.includes(a.user)).map((s) => s.id).join()
  useEffect(() => { if (unseen) void a.markSignalsSeen(unseen.split(',')) }, [unseen]) // eslint-disable-line react-hooks/exhaustive-deps
  const run = a.signalRun
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <p className="mr-auto text-sm text-muted-foreground">
          Companies advertising acquisitions and origination roles, found every Monday from LinkedIn, Indeed, ZipRecruiter, Glassdoor and career pages.
          {run ? ` Last updated ${new Date(run.lastRun).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}: ${run.returned} postings found, ${run.kept} kept, ${run.matched} already in your prospects${run.screened ? `, ${run.screened} screened out` : ''}.` : ' The first weekly run hasn\'t happened yet.'}
        </p>
        <select aria-label="Type" value={type} onChange={(e) => setType(e.target.value)} className="h-9 rounded-md border border-input bg-background px-3 text-sm"><option value="All">All types</option>{types.map((t) => <option key={t}>{t}</option>)}</select>
        <select aria-label="Which signals" value={show} onChange={(e) => setShow(e.target.value as typeof show)} className="h-9 rounded-md border border-input bg-background px-3 text-sm"><option value="open">New and perfect fits</option><option value="all">All, including added and dismissed</option></select>
      </div>
      {fits.length > 0 && (
        <section className="mb-6">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold"><Target className="size-4 text-primary" />Perfect fits <span className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground">{fits.length}</span><span className="font-normal text-muted-foreground">Prospects you already have, now paying to hire for origination. Reach out first.</span></h3>
          <div className="grid gap-3 lg:grid-cols-2">{fits.map((s) => <SignalCard key={s.id} s={s} match={byId.get(s.matchedProspectId!) ?? null} onOpenProspect={onOpenProspect} />)}</div>
        </section>
      )}
      {others.length ? (
        <section>
          {fits.length > 0 && <h3 className="mb-3 text-sm font-semibold">New companies hiring</h3>}
          <div className="grid gap-3 lg:grid-cols-2">{others.map((s) => <SignalCard key={s.id} s={s} match={null} onOpenProspect={onOpenProspect} />)}</div>
        </section>
      ) : !fits.length && <Empty>{a.signals.length ? 'No hiring signals match these filters.' : 'No hiring signals yet. They arrive every Monday once the weekly search is connected.'}</Empty>}

      {/* Everything else the search returned, with the reason the filters set it aside */}
      {screened.length > 0 && (
        <section className="mt-8">
          <button onClick={() => setShowScreened(!showScreened)} aria-expanded={showScreened} className="flex w-full items-center gap-2 rounded-lg border bg-card px-4 py-3 text-left text-sm transition-colors hover:bg-accent">
            <Filter className="size-4 text-muted-foreground" />
            <span className="font-medium">Screened out</span>
            <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-muted-foreground">{screened.length}</span>
            <span className="hidden text-muted-foreground sm:inline">Postings the search found but filtered out. Promote any that deserve a look.</span>
            <ChevronDown className={cn('ml-auto size-4 text-muted-foreground transition-transform', showScreened && 'rotate-180')} />
          </button>
          {showScreened && (
            <Card className="mt-2 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-sm">
                  <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="px-4 py-2.5 font-medium">Company and role</th><th className="px-3 py-2.5 font-medium">Where</th><th className="px-3 py-2.5 font-medium">Why it was screened out</th><th className="w-56" /></tr></thead>
                  <tbody className="divide-y">
                    {[...screened].sort((x, y) => x.screenReason.localeCompare(y.screenReason) || x.company.localeCompare(y.company)).map((s) => {
                      const match = s.matchedProspectId ? byId.get(s.matchedProspectId) : undefined
                      return (
                        <tr key={s.id} className="hover:bg-accent/40">
                          <td className="px-4 py-2.5">
                            <span className="flex items-center gap-1.5 font-medium">{s.company}{match && <Badge tone="gold">In your prospects</Badge>}</span>
                            <span className="block text-xs text-muted-foreground">{s.title}</span>
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5 text-xs text-muted-foreground">{place(s) || (s.remote ? 'Remote' : '—')}</td>
                          <td className="px-3 py-2.5 text-xs text-muted-foreground">{s.screenReason || 'Filtered out'}</td>
                          <td className="whitespace-nowrap px-3 py-2.5 text-right">
                            {s.url && <a href={s.url} target="_blank" rel="noreferrer" className="mr-1 inline-flex h-8 items-center gap-1 rounded-md px-2 text-[13px] text-muted-foreground hover:bg-accent hover:text-foreground">Posting<ExternalLink className="size-3.5" /></a>}
                            <Btn size="sm" onClick={() => { void a.setSignalStatus(s.id, 'New'); a.notify(`${s.company} moved into Hiring signals`) }}><ArrowUpRight />Move to signals</Btn>
                          </td>
                        </tr>
                      )
                    })}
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
