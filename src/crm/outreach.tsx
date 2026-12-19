// CRM for prospects: logging reachouts (touches), the prospect record, and outreach blocks
// (lists of prospects that one person works through in a scheduled slot on the weekly calendar).
import { useState, type FormEvent, type ReactNode } from 'react'
import { Ban, CalendarPlus, Check, FileText, Globe, Mail, MessageSquare, Phone, RotateCcw, Star, ThumbsUp, Trash2, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Avatar, Badge, Btn, Empty, Modal, inputCls, labelCls } from '@/ui'
import {
  DQ_REASONS, PROSPECT_TYPES, FITS, PROSPECT_STATUSES, STAFF_NAMES, TOUCH_KINDS, TOUCH_OUTCOMES, shortDate,
  type Fit, type OutreachBlock, type Prospect, type ProspectFlag, type ProspectPatch, type ProspectStatus, type TouchKind, type TouchOutcome,
} from './data'
import { normAssets, normLinkedIn, normPhone, normState, normWebsite } from './normalize'
import { useAdmin } from './store'
import { useStore } from '@/store'
import { TemplateBank } from './templates'

// ---------------------------------------------------------------- small helpers
export const localISO = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const clock = (hhmm: string, addMins = 0) => {
  const [h, m] = hhmm.split(':').map(Number)
  const t = h * 60 + m + addMins
  const hh = Math.floor(t / 60) % 24
  return `${hh % 12 || 12}:${String(t % 60).padStart(2, '0')} ${hh < 12 ? 'AM' : 'PM'}`
}
export function ago(iso: string): string {
  const s = (Date.now() - Date.parse(iso)) / 1000
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`
  if (s < 86400 * 30) return `${Math.floor(s / 86400)}d ago`
  return shortDate(iso.slice(0, 10))
}
const when = (iso: string) => new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

function LinkedInGlyph({ className }: { className?: string }) {
  return <span aria-hidden className={cn('inline-flex items-center justify-center rounded-[3px] border border-current text-[8px] font-bold leading-none', className)}>in</span>
}
export const KIND_META: Record<TouchKind, { short: string; Icon: (p: { className?: string }) => ReactNode }> = {
  Emailed: { short: 'Email', Icon: Mail },
  'Website reachout': { short: 'Website', Icon: Globe },
  Call: { short: 'Call', Icon: Phone },
  'LinkedIn reachout': { short: 'LinkedIn', Icon: LinkedInGlyph },
}
export const FIT_TONE: Record<Fit, 'green' | 'gold' | 'muted'> = { High: 'green', Medium: 'gold', Low: 'muted' }

// One muted hue per reachout channel, for the coverage bar
export const KIND_HUE: Record<TouchKind, string> = {
  Emailed: 'bg-sky-500/45',
  'Website reachout': 'bg-violet-500/40',
  Call: 'bg-amber-500/50',
  'LinkedIn reachout': 'bg-teal-500/45',
}
export const channelsReached = (p: Prospect) => TOUCH_KINDS.filter((k) => p.touches.some((t) => t.kind === k))
export const allChannelsReached = (p: Prospect) => channelsReached(p).length === TOUCH_KINDS.length

// Four small cells, one per channel, filled once the prospect has been reached that way
export function ChannelBar({ p, className }: { p: Prospect; className?: string }) {
  const done = channelsReached(p)
  const label = done.length ? `Reached by ${done.map((k) => KIND_META[k].short.toLowerCase()).join(', ')} (${done.length} of 4 channels)` : 'Not reached on any channel yet'
  return (
    <span role="img" aria-label={label} title={label} className={cn('grid w-24 grid-cols-4 gap-0.5', className)}>
      {TOUCH_KINDS.map((k) => <span key={k} className={cn('h-1.5 rounded-full', done.includes(k) ? KIND_HUE[k] : 'bg-foreground/10')} />)}
    </span>
  )
}
export const STATUS_TONE: Record<ProspectStatus, 'outline' | 'gold' | 'green' | 'muted' | 'default'> = { New: 'outline', Contacted: 'default', 'Meeting booked': 'gold', 'Proposal sent': 'gold', Won: 'green', 'Not a fit': 'muted' }
export const displayName = (p: Prospect) => p.company || p.name
export const contactLine = (p: Prospect) => (p.name && p.name !== p.company ? p.name : '')

// The ways to reach a prospect, as links
export function ContactLinks({ p, className }: { p: Prospect; className?: string }) {
  const link = 'inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs transition-colors hover:border-primary hover:text-primary'
  const any = p.email || p.phone || p.website || p.linkedin
  return (
    <div className={cn('flex flex-wrap gap-1.5', className)}>
      {p.email && <a className={link} href={`mailto:${p.email}`}><Mail className="size-3.5" />{p.email}</a>}
      {p.phone && <a className={link} href={`tel:${p.phone.replace(/\D/g, '')}`}><Phone className="size-3.5" />{p.phone}</a>}
      {p.website && <a className={link} href={p.website} target="_blank" rel="noreferrer"><Globe className="size-3.5" />{p.website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}</a>}
      {p.linkedin && <a className={link} href={p.linkedin} target="_blank" rel="noreferrer"><LinkedInGlyph className="size-3.5" />LinkedIn</a>}
      {!any && <span className="text-xs text-muted-foreground">No contact details yet</span>}
    </div>
  )
}

// ---------------------------------------------------------------- logging a reachout
// Pick the channel, optionally an outcome and a note, then log it.
export function LogTouch({ p, blockId = null, defaultKind = null, compact = false, onLogged }: { p: Prospect; blockId?: string | null; defaultKind?: TouchKind | null; compact?: boolean; onLogged?: () => void }) {
  const a = useAdmin()
  const [kind, setKind] = useState<TouchKind | null>(compact ? null : defaultKind)
  const [outcome, setOutcome] = useState<TouchOutcome | ''>('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e?: FormEvent) => {
    e?.preventDefault()
    if (!kind) return
    setBusy(true)
    const ok = await a.logTouch(p.id, { kind, outcome, note }, blockId)
    setBusy(false)
    if (!ok) return
    a.notify(`${KIND_META[kind].short} logged for ${displayName(p)}`)
    setKind(compact ? null : defaultKind); setOutcome(''); setNote('')
    onLogged?.()
  }
  return (
    <form onSubmit={(e) => void submit(e)} className="grid gap-2">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={`Log a reachout to ${displayName(p)}`}>
        {TOUCH_KINDS.map((k) => {
          const { short, Icon } = KIND_META[k]
          const on = kind === k
          return (
            <button key={k} type="button" aria-pressed={on} onClick={() => setKind(on && compact ? null : k)} className={cn('inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors', on ? 'border-primary bg-primary/15 text-primary' : 'hover:bg-accent', defaultKind === k && !on && 'border-primary/50')}>
              <Icon className="size-3.5" />{short}
            </button>
          )
        })}
      </div>
      {kind && (
        <div className="grid gap-2 rounded-lg border bg-background p-2.5">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Outcome">
            {TOUCH_OUTCOMES.map((o) => (
              <button key={o} type="button" aria-pressed={outcome === o} onClick={() => setOutcome(outcome === o ? '' : o)} className={cn('rounded-full border px-2.5 py-0.5 text-xs transition-colors', outcome === o ? 'border-primary bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}>{o}</button>
            ))}
          </div>
          <div className="flex gap-2">
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional)" aria-label="Note" className={cn(inputCls, 'h-8 text-[13px]')} />
            <Btn type="submit" variant="primary" size="sm" disabled={busy}>{busy ? 'Saving…' : `Log ${KIND_META[kind].short.toLowerCase()}`}</Btn>
          </div>
        </div>
      )}
    </form>
  )
}

// Reachouts and notes together, newest first
export function ActivityFeed({ p }: { p: Prospect }) {
  const a = useAdmin()
  type Item = { id: string; at: string; by: string; node: ReactNode; remove: () => void; label: string }
  const items: Item[] = [
    ...p.touches.map((t) => {
      const { Icon } = KIND_META[t.kind] ?? KIND_META.Emailed
      return { id: t.id, at: t.at, by: t.by, label: `this ${t.kind.toLowerCase()} entry`, remove: () => void a.removeTouch(p.id, t.id), node: (
        <>
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"><Icon className="size-4" /></span>
          <div className="min-w-0 flex-1">
            <p className="text-sm"><span className="font-medium">{t.kind}</span>{t.outcome && <> · {t.outcome}</>}</p>
            {t.note && <p className="mt-0.5 text-sm text-muted-foreground">{t.note}</p>}
            <p className="mt-1 text-xs text-muted-foreground">{t.by} · {when(t.at)}{t.blockId && ' · from an outreach block'}</p>
          </div>
        </>
      ) }
    }),
    ...p.comments.map((c) => ({ id: c.id, at: c.at, by: c.by, label: 'this note', remove: () => void a.removeComment(p.id, c.id), node: (
      <>
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"><MessageSquare className="size-4" /></span>
        <div className="min-w-0 flex-1">
          <p className="whitespace-pre-wrap text-sm">{c.text}</p>
          <p className="mt-1 text-xs text-muted-foreground">Note · {c.by} · {when(c.at)}</p>
        </div>
      </>
    ) })),
  ].sort((x, y) => y.at.localeCompare(x.at))
  if (!items.length) return <p className="text-sm text-muted-foreground">No reachouts or notes yet.</p>
  return (
    <ol className="grid gap-2">
      {items.map((x) => (
        <li key={x.id} className="group flex gap-3 rounded-lg border bg-background p-3">
          {x.node}
          <button onClick={x.remove} aria-label={`Remove ${x.label}`} className="self-start rounded p-1 text-muted-foreground opacity-0 transition-opacity hover:text-red-500 focus-visible:opacity-100 group-hover:opacity-100"><Trash2 className="size-3.5" /></button>
        </li>
      ))}
    </ol>
  )
}

// A note on a prospect that isn't a reachout: context, research, a heads-up for whoever calls next
export function NoteComposer({ p }: { p: Prospect }) {
  const a = useAdmin()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    setBusy(true)
    const ok = await a.addComment(p.id, text)
    setBusy(false)
    if (ok) setText('')
  }
  return (
    <form onSubmit={(e) => void submit(e)} className="flex items-start gap-2">
      <textarea value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) void submit(e) }} rows={2} placeholder="Add a note for the team (Ctrl+Enter to save)" aria-label={`Note on ${displayName(p)}`} className={cn(inputCls, 'h-auto min-h-9 py-2')} />
      <Btn type="submit" disabled={busy || !text.trim()}>{busy ? 'Saving…' : 'Add note'}</Btn>
    </form>
  )
}

// ---------------------------------------------------------------- banks and disqualifying
export const FLAG_META: Record<ProspectFlag, { label: string; Icon: typeof Star; tone: string }> = {
  Interested: { label: 'Shown interest', Icon: ThumbsUp, tone: 'text-emerald-600 dark:text-emerald-300' },
  Priority: { label: 'Priority', Icon: Star, tone: 'text-primary' },
}
const isDq = (p: Prospect) => p.status === 'Not a fit'

// Moves prospects into a bank (or back out), or disqualifies / restores them
export function useBanking() {
  const a = useAdmin()
  return {
    flag: (ids: string[], flag: ProspectFlag | null) => {
      const patch: ProspectPatch = { flag }
      // Banking a disqualified prospect brings it back
      if (flag && ids.some((id) => { const p = a.prospects.find((x) => x.id === id); return p && isDq(p) })) Object.assign(patch, { status: 'Contacted', dqReason: '' })
      void a.updateProspects(ids, patch)
      a.notify(flag ? `${ids.length === 1 ? 'Moved' : `${ids.length} moved`} to ${FLAG_META[flag].label}` : 'Moved back to the prospect list')
    },
    disqualify: (ids: string[], reason: string) => {
      void a.updateProspects(ids, { status: 'Not a fit', dqReason: reason, flag: null })
      a.notify(`${ids.length === 1 ? 'Prospect' : `${ids.length} prospects`} disqualified`)
    },
    restore: (p: Prospect) => {
      void a.updateProspects([p.id], { status: p.touches.length ? 'Contacted' : 'New', dqReason: '' })
      a.notify(`${displayName(p)} is back on the list`)
    },
  }
}

export function DqModal({ ids, onClose, onDone }: { ids: string[]; onClose: () => void; onDone?: () => void }) {
  const bank = useBanking()
  const [reason, setReason] = useState<string>(DQ_REASONS[0])
  const [other, setOther] = useState('')
  const final = reason === 'Other' ? other.trim() : reason
  return (
    <Modal title={ids.length === 1 ? 'Disqualify this prospect' : `Disqualify ${ids.length} prospects`} onClose={onClose}>
      <p className="text-sm text-muted-foreground">Disqualified prospects leave the working list. Find them again with the "Disqualified" filter, and restore them at any time.</p>
      <fieldset className="mt-4 grid gap-2">
        <legend className={labelCls}>Reason</legend>
        {DQ_REASONS.map((r) => (
          <label key={r} className="flex items-center gap-2 text-sm"><input type="radio" name="dq" checked={reason === r} onChange={() => setReason(r)} className="accent-[var(--primary)]" />{r}</label>
        ))}
        {reason === 'Other' && <input value={other} onChange={(e) => setOther(e.target.value)} placeholder="What's the reason?" aria-label="Other reason" autoFocus className={inputCls} />}
      </fieldset>
      <div className="mt-5 flex justify-end gap-2"><Btn onClick={onClose}>Cancel</Btn><Btn variant="danger" disabled={!final} onClick={() => { bank.disqualify(ids, final); onDone?.(); onClose() }}><Ban />Disqualify</Btn></div>
    </Modal>
  )
}

// ---------------------------------------------------------------- prospect record
type TextKey = 'name' | 'company' | 'email' | 'phone' | 'website' | 'linkedin' | 'market' | 'note'
const CLEAN: Partial<Record<TextKey, (v: string) => string>> = { phone: (v) => normPhone(v) || v.trim(), website: (v) => normWebsite(v) || v.trim(), linkedin: (v) => normLinkedIn(v) || v.trim(), market: (v) => normState(v) || v.trim().toUpperCase() }

export function ProspectRecord({ id, onClose }: { id: string; onClose: () => void }) {
  const a = useAdmin()
  const s = useStore()
  const p = a.prospects.find((x) => x.id === id)
  const bank = useBanking()
  const [blocking, setBlocking] = useState(false)
  const [dq, setDq] = useState(false)
  // The script picker, and the section it opens on: 'Cold email' when it was opened to send an email
  const [scripts, setScripts] = useState<false | 'scripts' | 'email'>(false)
  if (!p) return <Modal title="Prospect" onClose={onClose}><Empty>This prospect was deleted.</Empty></Modal>
  const set = (patch: ProspectPatch) => void a.updateProspects([p.id], patch)
  const text = (key: TextKey, label: string, span = false) => (
    <label className={cn('block', span && 'sm:col-span-2')}>
      <span className={labelCls}>{label}</span>
      <input key={`${p.id}-${key}-${p[key]}`} defaultValue={p[key]} className={inputCls} onBlur={(e) => { const v = (CLEAN[key] ?? ((x: string) => x.trim()))(e.target.value); if (v !== p[key]) set({ [key]: v }) }} />
    </label>
  )
  const inBlocks = a.blocks.filter((b) => b.prospectIds.includes(p.id))
  return (
    <Modal title={displayName(p)} onClose={onClose} wide>
      <div className="grid gap-5">
        <div className="flex flex-wrap items-center gap-2">
          {isDq(p) ? (
            <>
              <Badge tone="red"><Ban />Disqualified{p.dqReason && `: ${p.dqReason}`}</Badge>
              <Btn size="sm" onClick={() => bank.restore(p)}><RotateCcw />Restore to the list</Btn>
            </>
          ) : (
            <>
              {(Object.keys(FLAG_META) as ProspectFlag[]).map((f) => {
                const { label, Icon, tone } = FLAG_META[f]
                const on = p.flag === f
                return <Btn key={f} size="sm" aria-pressed={on} onClick={() => bank.flag([p.id], on ? null : f)} className={cn(on && 'border-primary bg-primary/10')}><Icon className={cn(on && tone)} />{on ? `In ${label}` : label}</Btn>
              })}
              <Btn size="sm" variant="ghost" onClick={() => setDq(true)}><Ban />Disqualify</Btn>
            </>
          )}
          <Btn size="sm" className="ml-auto" onClick={() => s.planEvent({ kind: 'Follow-up', title: `Follow up: ${displayName(p)}`, prospect_id: p.id, assignees: [p.assignee ?? a.user], time: '10:00', mins: 30 })}><CalendarPlus />Schedule follow-up</Btn>
          <Btn size="sm" onClick={() => setScripts('email')} title="Pick an email script, fill it in and send it from your 1Oak Gmail"><Mail />Send an email</Btn>
          <Btn size="sm" onClick={() => setScripts('scripts')}><FileText />Scripts</Btn>
        </div>
        <div>
          {contactLine(p) && <p className="text-sm font-medium">{contactLine(p)}</p>}
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {p.type && <Badge tone="outline">{p.type}</Badge>}
            <Badge tone={FIT_TONE[p.fit]}>{p.fit} fit</Badge>
            {p.market && <Badge tone="outline">{p.market}</Badge>}
            {p.assets.map((t) => <Badge key={t} tone="muted">{t}</Badge>)}
          </div>
          {p.note && <p className="mt-3 text-sm text-muted-foreground">{p.note}</p>}
          {s.events.filter((e) => e.prospect_id === p.id && !e.done).sort((x, y) => x.date.localeCompare(y.date)).slice(0, 2).map((e) => (
            <button key={e.id} onClick={() => s.planEvent(e)} className="mt-3 flex w-full items-center gap-2 rounded-lg border border-emerald-oak/40 bg-emerald-oak/10 px-3 py-2 text-left text-sm">
              <CalendarPlus className="size-4 shrink-0 text-emerald-oak" /><span className="min-w-0 flex-1 truncate"><span className="font-medium">{e.title}</span> · {new Date(`${e.date}T12:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}{e.time ? ` at ${e.time}` : ''}</span><span className="shrink-0 text-xs text-muted-foreground">{e.assignees.join(', ')}</span>
            </button>
          ))}
          <ContactLinks p={p} className="mt-3" />
        </div>

        <section>
          <h3 className="mb-2 text-sm font-semibold">Log a reachout</h3>
          <LogTouch p={p} />
        </section>

        <section className="grid gap-2">
          <h3 className="flex items-center justify-between text-sm font-semibold">Activity <span className="font-normal text-muted-foreground">{p.touches.length} reachout{p.touches.length === 1 ? '' : 's'} · {p.comments.length} note{p.comments.length === 1 ? '' : 's'}</span></h3>
          <NoteComposer p={p} />
          <ActivityFeed p={p} />
        </section>

        <section className="grid gap-5 border-t pt-5 sm:grid-cols-2">
          <h3 className="text-sm font-semibold sm:col-span-2">Details</h3>
          <label className="block"><span className={labelCls}>Assigned to</span><select value={p.assignee ?? ''} onChange={(e) => set({ assignee: e.target.value || null })} className={inputCls}><option value="">Unassigned</option>{STAFF_NAMES.map((s) => <option key={s}>{s}</option>)}</select></label>
          <label className="block"><span className={labelCls}>Status</span><select value={p.status} onChange={(e) => set({ status: e.target.value as ProspectStatus })} className={inputCls}>{PROSPECT_STATUSES.map((s) => <option key={s}>{s}</option>)}</select></label>
          <label className="block"><span className={labelCls}>Type</span><select value={p.type} onChange={(e) => set({ type: e.target.value })} className={inputCls}><option value="">Not set</option>{PROSPECT_TYPES.map((t) => <option key={t}>{t}</option>)}</select></label>
          <label className="block"><span className={labelCls}>Fit</span><select value={p.fit} onChange={(e) => set({ fit: e.target.value as Fit })} className={inputCls}>{FITS.map((f) => <option key={f}>{f}</option>)}</select></label>
          {text('company', 'Company')}
          {text('name', 'Contact name')}
          {text('email', 'Email')}
          {text('phone', 'Phone')}
          {text('website', 'Website')}
          {text('linkedin', 'LinkedIn')}
          {text('market', 'State')}
          <label className="block"><span className={labelCls}>Asset focus</span><input key={`${p.id}-assets-${p.assets.join()}`} defaultValue={p.assets.join(', ')} onBlur={(e) => { const v = normAssets(e.target.value); if (v.join() !== p.assets.join()) set({ assets: v }) }} className={inputCls} /></label>
          {text('note', 'Note', true)}
          <p className="text-xs text-muted-foreground sm:col-span-2">From {p.source || 'a manual entry'}{p.at && `, added ${shortDate(p.at)}`}. Changes save when you leave a field.</p>
        </section>

        <div className="flex flex-wrap items-center gap-2 border-t pt-4">
          <p className="mr-auto text-xs text-muted-foreground">{inBlocks.length ? `In ${inBlocks.length} outreach block${inBlocks.length === 1 ? '' : 's'}: ${inBlocks.map((b) => b.title).join(', ')}` : 'Not in an outreach block'}</p>
          <Btn onClick={() => setBlocking(true)}><CalendarPlus />Add to an outreach block</Btn>
        </div>
      </div>
      {blocking && <NewBlockModal prospectIds={[p.id]} onClose={() => setBlocking(false)} />}
      {dq && <DqModal ids={[p.id]} onClose={() => setDq(false)} />}
      {scripts && <Modal title={scripts === 'email' ? `Choose an email for ${displayName(p)}` : `Scripts for ${displayName(p)}`} onClose={() => setScripts(false)} wide><TemplateBank key={scripts} prospect={p} compact start={scripts === 'email' ? 'Cold email' : undefined} /></Modal>}
    </Modal>
  )
}

// ---------------------------------------------------------------- outreach blocks
export function NewBlockModal({ prospectIds, onClose, onDone }: { prospectIds: string[]; onClose: () => void; onDone?: () => void }) {
  const a = useAdmin()
  const upcoming = a.blocks.filter((b) => b.date >= localISO())
  const [mode, setMode] = useState<'new' | 'existing'>('new')
  const [channel, setChannel] = useState<OutreachBlock['channel']>('Call')
  const [existing, setExisting] = useState(upcoming[0]?.id ?? '')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const n = prospectIds.length
  const label = channel === 'Mixed' ? 'Outreach' : KIND_META[channel].short
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setErr(null)
    if (mode === 'existing') {
      if (!existing) return setErr('Choose a block.')
      setBusy(true)
      const ok = await a.addToBlock(existing, prospectIds)
      setBusy(false)
      if (!ok) return
      a.notify(`${n} prospect${n === 1 ? '' : 's'} added to ${a.blocks.find((b) => b.id === existing)?.title ?? 'the block'}`)
    } else {
      const f = new FormData(e.currentTarget)
      const v = (k: string) => String(f.get(k) ?? '').trim()
      if (!v('date')) return setErr('Choose a date.')
      setBusy(true)
      const id = await a.addBlock({ title: v('title') || `${label} block`, channel, assignee: v('assignee'), date: v('date'), start: v('start') || '09:00', mins: Number(v('mins')) || 60, prospectIds })
      setBusy(false)
      if (!id) return
      a.notify(`Outreach block scheduled for ${shortDate(v('date'))}`)
    }
    onDone?.()
    onClose()
  }
  return (
    <Modal title={`Add ${n} prospect${n === 1 ? '' : 's'} to an outreach block`} onClose={onClose} wide>
      <form onSubmit={(e) => void submit(e)} noValidate className="grid gap-5 sm:grid-cols-2">
        <div role="tablist" aria-label="Block" className="flex gap-1 rounded-lg border p-1 sm:col-span-2">
          {(['new', 'existing'] as const).map((m) => <button key={m} type="button" role="tab" aria-selected={mode === m} disabled={m === 'existing' && !upcoming.length} onClick={() => setMode(m)} className={cn('flex-1 rounded-md px-3 py-1.5 text-sm transition-colors disabled:opacity-40', mode === m ? 'bg-primary/15 font-medium text-primary' : 'text-muted-foreground hover:text-foreground')}>{m === 'new' ? 'New block' : `Existing block (${upcoming.length})`}</button>)}
        </div>
        {mode === 'existing' ? (
          <div className="sm:col-span-2"><label htmlFor="bk-existing" className={labelCls}>Upcoming block</label><select id="bk-existing" value={existing} onChange={(e) => setExisting(e.target.value)} className={inputCls}>{upcoming.map((b) => <option key={b.id} value={b.id}>{b.title} · {b.assignee} · {shortDate(b.date)} {clock(b.start)} · {b.prospectIds.length} prospects</option>)}</select></div>
        ) : (
          <>
            <div><label htmlFor="bk-channel" className={labelCls}>Channel</label><select id="bk-channel" value={channel} onChange={(e) => setChannel(e.target.value as OutreachBlock['channel'])} className={inputCls}>{TOUCH_KINDS.map((k) => <option key={k} value={k}>{k}</option>)}<option value="Mixed">Mixed</option></select></div>
            <div><label htmlFor="bk-title" className={labelCls}>Title</label><input id="bk-title" name="title" key={label} defaultValue={`${label} block`} className={inputCls} /></div>
            <div><label htmlFor="bk-assignee" className={labelCls}>Assigned to</label><select id="bk-assignee" name="assignee" defaultValue={a.user} className={inputCls}>{STAFF_NAMES.map((s) => <option key={s}>{s}</option>)}</select></div>
            <div><label htmlFor="bk-date" className={labelCls}>Date</label><input id="bk-date" name="date" type="date" defaultValue={localISO()} className={inputCls} /></div>
            <div><label htmlFor="bk-start" className={labelCls}>Starts</label><input id="bk-start" name="start" type="time" defaultValue="10:00" className={inputCls} /></div>
            <div><label htmlFor="bk-mins" className={labelCls}>Length</label><select id="bk-mins" name="mins" defaultValue="60" className={inputCls}>{[30, 60, 90, 120, 180, 240].map((m) => <option key={m} value={m}>{m < 60 ? `${m} min` : `${m / 60} hr${m > 60 ? 's' : ''}`}</option>)}</select></div>
          </>
        )}
        {err && <p role="alert" className="text-sm text-red-600 dark:text-red-300 sm:col-span-2">{err}</p>}
        <div className="flex justify-end gap-2 sm:col-span-2"><Btn onClick={onClose}>Cancel</Btn><Btn type="submit" variant="primary" disabled={busy}>{busy ? 'Saving…' : mode === 'new' ? 'Schedule block' : 'Add to block'}</Btn></div>
      </form>
    </Modal>
  )
}

// Working an outreach block: every prospect in it, with their contact links and one-tap reachout logging
export function BlockModal({ id, onClose }: { id: string; onClose: () => void }) {
  const a = useAdmin()
  const b = a.blocks.find((x) => x.id === id)
  const [confirming, setConfirming] = useState(false)
  if (!b) return <Modal title="Outreach block" onClose={onClose}><Empty>This block was deleted.</Empty></Modal>
  const people = b.prospectIds.map((pid) => a.prospects.find((p) => p.id === pid)).filter((p): p is Prospect => !!p)
  const done = people.filter((p) => b.done.includes(p.id)).length
  const pct = people.length ? Math.round((done / people.length) * 100) : 0
  const channel = b.channel === 'Mixed' ? null : b.channel
  return (
    <Modal title={b.title} onClose={onClose} wide>
      <div className="grid gap-5">
        <div className="grid gap-3 sm:grid-cols-4">
          <label className="block"><span className={labelCls}>Assigned to</span><select value={b.assignee} onChange={(e) => void a.updateBlock(b.id, { assignee: e.target.value })} className={inputCls}>{STAFF_NAMES.map((s) => <option key={s}>{s}</option>)}</select></label>
          <label className="block"><span className={labelCls}>Date</span><input type="date" value={b.date} onChange={(e) => e.target.value && void a.updateBlock(b.id, { date: e.target.value })} className={inputCls} /></label>
          <label className="block"><span className={labelCls}>Starts</span><input type="time" value={b.start} onChange={(e) => e.target.value && void a.updateBlock(b.id, { start: e.target.value })} className={inputCls} /></label>
          <label className="block"><span className={labelCls}>Channel</span><select value={b.channel} onChange={(e) => void a.updateBlock(b.id, { channel: e.target.value as OutreachBlock['channel'] })} className={inputCls}>{TOUCH_KINDS.map((k) => <option key={k} value={k}>{k}</option>)}<option value="Mixed">Mixed</option></select></label>
        </div>
        <div>
          <div className="mb-1.5 flex justify-between text-xs text-muted-foreground"><span>{done} of {people.length} reached</span><span>{clock(b.start)} to {clock(b.start, b.mins)}</span></div>
          <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Block progress"><div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${pct}%` }} /></div>
        </div>
        {people.length ? (
          <ul className="grid gap-2">
            {people.map((p) => {
              const isDone = b.done.includes(p.id)
              const last = p.touches.reduce<typeof p.touches[number] | null>((m, t) => (!m || t.at > m.at ? t : m), null)
              return (
                <li key={p.id} className={cn('rounded-lg border p-3', isDone && 'bg-primary/[0.05]')}>
                  <div className="flex items-start gap-3">
                    <button onClick={() => void a.toggleBlockDone(b.id, p.id, !isDone)} aria-label={isDone ? `Mark ${displayName(p)} not reached` : `Mark ${displayName(p)} reached without logging`} className={cn('mt-0.5 flex size-5 shrink-0 items-center justify-center rounded border transition-colors', isDone ? 'border-primary bg-primary text-primary-foreground' : 'hover:border-primary')}>{isDone && <Check className="size-3.5" />}</button>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{displayName(p)}{contactLine(p) && <span className="font-normal text-muted-foreground"> · {contactLine(p)}</span>}</p>
                      <p className="text-xs text-muted-foreground">{[p.type, p.market, `${p.fit} fit`].filter(Boolean).join(' · ')}{last && ` · last: ${KIND_META[last.kind]?.short ?? last.kind} ${ago(last.at)}`}</p>
                      <ContactLinks p={p} className="mt-2" />
                      <div className="mt-2"><LogTouch p={p} blockId={b.id} defaultKind={channel} compact /></div>
                    </div>
                    <button onClick={() => void a.removeFromBlock(b.id, p.id)} aria-label={`Remove ${displayName(p)} from this block`} className="rounded p-1 text-muted-foreground hover:text-red-500"><X className="size-4" /></button>
                  </div>
                </li>
              )
            })}
          </ul>
        ) : <Empty>No prospects in this block. Add them from the Prospects list.</Empty>}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
          {confirming
            ? <span className="flex items-center gap-2 text-sm">Delete this block? Logged reachouts are kept.<Btn size="sm" variant="danger" onClick={() => { void a.removeBlock(b.id); onClose() }}>Delete</Btn><Btn size="sm" onClick={() => setConfirming(false)}>Keep</Btn></span>
            : <Btn variant="ghost" onClick={() => setConfirming(true)}><Trash2 />Delete block</Btn>}
          <Btn variant="primary" onClick={onClose}>Done</Btn>
        </div>
      </div>
    </Modal>
  )
}

// The block as a card: used on the Outreach blocks list and the weekly calendar
export function BlockCard({ b, onOpen, dense = false }: { b: OutreachBlock; onOpen: () => void; dense?: boolean }) {
  const a = useAdmin()
  const total = b.prospectIds.filter((id) => a.prospects.some((p) => p.id === id)).length
  const done = b.done.filter((id) => b.prospectIds.includes(id)).length
  const Icon = b.channel === 'Mixed' ? CalendarPlus : KIND_META[b.channel].Icon
  return (
    <button onClick={onOpen} className={cn('w-full rounded-md border border-l-[3px] border-l-primary bg-primary/[0.06] text-left transition-colors hover:bg-primary/10', dense ? 'p-2.5' : 'p-4')}>
      <p className="font-mono text-[11px] text-muted-foreground">{!dense && `${shortDate(b.date)} · `}{clock(b.start)} to {clock(b.start, b.mins)}</p>
      <p className={cn('mt-0.5 flex items-center gap-1.5 font-medium leading-snug', dense ? 'text-sm' : 'text-base')}><Icon className="size-3.5 shrink-0 text-primary" />{b.title}</p>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></div>
      <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground"><Avatar name={b.assignee} className="size-5 text-[9px]" />{b.assignee} · {done}/{total} reached</p>
    </button>
  )
}

export function BlocksList() {
  const a = useAdmin()
  const [who, setWho] = useState<string>(STAFF_NAMES.includes(a.user as never) ? a.user : 'All')
  const [range, setRange] = useState<'upcoming' | 'past' | 'all'>('upcoming')
  const [open, setOpen] = useState<string | null>(null)
  const today = localISO()
  const list = a.blocks
    .filter((b) => who === 'All' || b.assignee === who)
    .filter((b) => range === 'all' || (range === 'upcoming' ? b.date >= today : b.date < today))
  if (range === 'past') list.reverse()
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <p className="mr-auto text-sm text-muted-foreground">Select prospects on the Prospects tab, then "Add to outreach block" to schedule one. Blocks also show on the weekly calendar.</p>
        <select aria-label="Whose blocks" value={who} onChange={(e) => setWho(e.target.value)} className={cn(inputCls, 'w-auto')}><option value="All">Whole team</option>{STAFF_NAMES.map((s) => <option key={s}>{s}</option>)}</select>
        <select aria-label="When" value={range} onChange={(e) => setRange(e.target.value as typeof range)} className={cn(inputCls, 'w-auto')}><option value="upcoming">Today and upcoming</option><option value="past">Past</option><option value="all">All</option></select>
      </div>
      {list.length
        ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{list.map((b) => <BlockCard key={b.id} b={b} onOpen={() => setOpen(b.id)} />)}</div>
        : <Empty>{a.blocks.length ? 'No blocks match these filters.' : 'No outreach blocks yet.'}</Empty>}
      {open && <BlockModal id={open} onClose={() => setOpen(null)} />}
    </>
  )
}
