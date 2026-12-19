// The team calendar. Shows the events people schedule (deliverables such as "Soft Quote / Term Sheet", follow-ups, call
// blocks, meetings, site visits) alongside every date the portal already knows: task due dates, outreach blocks from
// Prospecting, closings, borrower payments, draws, maturities, expected closes and partner distributions.
import { useMemo, useState, type DragEvent } from 'react'
import { CalendarDays, CalendarPlus, Check, ChevronLeft, ChevronRight, Clock, Flame, Trash2, Users } from 'lucide-react'
import { DELIVERABLES, EVENT_KINDS, TEAM_NAMES, daysUntil, fmtFull, fmtUsd, heatOf, isoDay, type CalEvent, type EventKind, type Heat } from '../data/model'
import { useStore, type Store } from '../store'
import { useAdmin } from '../crm/store'
import { ProspectRecord } from '../crm/outreach'
import { Avatar, Badge, Btn, Card, CardHead, Empty, Modal, PageHead, inputCls, labelCls } from '../ui'
import { cn } from '@/lib/utils'

// ---------------------------------------------------------------- what the calendar shows
export type ItemKind = EventKind | 'Task' | 'Closing' | 'Payment due' | 'Draw' | 'Maturity' | 'Distribution' | 'Expected close'
export interface CalItem {
  key: string
  kind: ItemKind
  title: string
  sub: string
  date: string
  time: string | null
  mins: number | null
  people: string[]
  done: boolean
  event?: CalEvent // set when this is an event someone scheduled (editable, draggable)
  deal_id: string | null
  prospect_id: string | null
  partner_id: string | null
  client_id: string | null
  inbox_id: string | null
}

export const KIND_STYLE: Record<ItemKind, { dot: string; chip: string }> = {
  Deliverable: { dot: 'bg-[#c49a4c]', chip: 'bg-[#e4c386]/30 text-[#6b4f19] dark:text-[#f0ddb0] border-[#c49a4c]/40' },
  Deadline: { dot: 'bg-[#c4553a]', chip: 'bg-[#c4553a]/12 text-[#8f3420] dark:text-[#f1a08c] border-[#c4553a]/35' },
  'Follow-up': { dot: 'bg-[#3f9b58]', chip: 'bg-[#3f9b58]/12 text-[#25683a] dark:text-[#8fd6a3] border-[#3f9b58]/35' },
  'Call block': { dot: 'bg-[#5b84ad]', chip: 'bg-[#5b84ad]/12 text-[#2f5578] dark:text-[#a9c6e2] border-[#5b84ad]/35' },
  Meeting: { dot: 'bg-[#8a6fb0]', chip: 'bg-[#8a6fb0]/12 text-[#5a3f80] dark:text-[#c9b6e6] border-[#8a6fb0]/35' },
  'Site visit': { dot: 'bg-[#b5793a]', chip: 'bg-[#b5793a]/12 text-[#7d4f1f] dark:text-[#e6bf93] border-[#b5793a]/35' },
  Task: { dot: 'bg-[#8a9280]', chip: 'bg-muted text-foreground/80 border-border' },
  Closing: { dot: 'bg-[#232c17] dark:bg-[#fafaf8]', chip: 'bg-[#232c17] text-[#fafaf8] border-transparent dark:bg-[#fafaf8] dark:text-[#191f10]' },
  'Payment due': { dot: 'bg-[#5a6350]', chip: 'bg-muted text-muted-foreground border-border' },
  Draw: { dot: 'bg-[#c49a4c]', chip: 'bg-muted text-muted-foreground border-border' },
  Maturity: { dot: 'bg-[#c4553a]', chip: 'bg-muted text-muted-foreground border-border' },
  Distribution: { dot: 'bg-[#3f9b58]', chip: 'bg-muted text-muted-foreground border-border' },
  'Expected close': { dot: 'bg-[#232c17] dark:bg-[#fafaf8]', chip: 'bg-muted text-muted-foreground border-border' },
}
const AUTO_KINDS: ItemKind[] = ['Task', 'Closing', 'Payment due', 'Draw', 'Maturity', 'Distribution', 'Expected close']

export const HEAT_STYLE: Record<Heat, { label: (d: number) => string; chip: string; card: string }> = {
  cool: { label: (d) => `in ${d} days`, chip: 'border-border bg-muted text-muted-foreground', card: '' },
  warm: { label: (d) => `in ${d} days`, chip: 'border-[#e4c386] bg-[#e4c386]/25 text-[#6b4f19] dark:text-[#f0ddb0]', card: 'border-[#e4c386]/70' },
  hot: { label: (d) => (d === 1 ? 'tomorrow' : `in ${d} days`), chip: 'border-[#e07b39]/60 bg-[#e07b39]/15 text-[#9a4512] dark:text-[#f5b183]', card: 'border-[#e07b39]/70 shadow-[0_0_0_1px_rgba(224,123,57,0.25),0_6px_22px_-6px_rgba(224,123,57,0.55)]' },
  due: { label: () => 'today', chip: 'border-[#d2452c]/60 bg-[#d2452c]/15 text-[#a02a14] dark:text-[#f7a593]', card: 'border-[#d2452c]/80 shadow-[0_0_0_1px_rgba(210,69,44,0.35),0_8px_26px_-6px_rgba(210,69,44,0.65)]' },
  late: { label: (d) => `${-d} day${d === -1 ? '' : 's'} late`, chip: 'border-[#b3261e] bg-[#b3261e] text-white', card: 'border-[#b3261e] shadow-[0_0_0_2px_rgba(179,38,30,0.35),0_10px_30px_-6px_rgba(179,38,30,0.7)]' },
}

const fmtDay = (iso: string, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', opts)
const fmtTime = (t: string | null) => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}${m ? `:${String(m).padStart(2, '0')}` : ''}${h < 12 ? 'a' : 'p'}` }
const addDays = (iso: string, n: number) => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10) }
const mondayOf = (iso: string) => { const d = new Date(`${iso}T12:00:00`); const w = (d.getDay() + 6) % 7; return addDays(iso, -w) }

// The open deliverable on a deal or lead with the nearest date: what its card shows ("Term sheet needed by...")
export function dueFor(s: Store, ref: { deal_id?: string; inbox_id?: string }): CalEvent | null {
  const list = s.events.filter((e) => !e.done && (e.kind === 'Deliverable' || e.kind === 'Deadline') && (ref.deal_id ? e.deal_id === ref.deal_id : e.inbox_id === ref.inbox_id))
  return list.sort((a, b) => a.date.localeCompare(b.date))[0] ?? null
}

export function collectItems(s: Store, blocks: { id: string; title: string; assignee: string; date: string; start: string; mins: number; prospectIds: string[]; done: string[] }[]): CalItem[] {
  const base = { deal_id: null, prospect_id: null, partner_id: null, client_id: null, inbox_id: null, time: null, mins: null, done: false }
  const dealName = (id: string | null) => s.deals.find((d) => d.id === id)?.property ?? ''
  const out: CalItem[] = []
  for (const e of s.events) {
    const link = e.deal_id ? dealName(e.deal_id) : e.inbox_id ? `Lead: ${s.inbox.find((i) => i.id === e.inbox_id)?.company || s.inbox.find((i) => i.id === e.inbox_id)?.name}` : e.partner_id ? s.partners.find((p) => p.id === e.partner_id)?.name ?? '' : e.client_id ? s.clients.find((c) => c.id === e.client_id)?.name ?? '' : e.prospect_id ? 'Prospect' : ''
    out.push({ ...base, key: e.id, kind: e.kind, title: e.title, sub: e.deliverable ? `${e.deliverable} needed${link ? ` · ${link}` : ''}` : link, date: e.date, time: e.time, mins: e.mins, people: e.assignees, done: e.done, event: e, deal_id: e.deal_id, prospect_id: e.prospect_id, partner_id: e.partner_id, client_id: e.client_id, inbox_id: e.inbox_id })
  }
  for (const t of s.tasks) if (t.due) out.push({ ...base, key: `task-${t.id}`, kind: 'Task', title: t.title, sub: t.deal_id ? dealName(t.deal_id) : 'Task', date: t.due, people: t.assignee ? [t.assignee] : [], done: t.status === 'Done', deal_id: t.deal_id })
  for (const b of blocks) out.push({ ...base, key: `block-${b.id}`, kind: 'Call block', title: b.title, sub: `Prospecting · ${b.prospectIds.length} prospects, ${b.done.length} done`, date: b.date, time: b.start, mins: b.mins, people: [b.assignee], done: b.prospectIds.length > 0 && b.done.length >= b.prospectIds.length })
  for (const l of s.loans) {
    const d = s.deals.find((x) => x.id === l.deal_id)
    const owner = d?.assigned_to ? [d.assigned_to] : []
    const client = s.clients.find((c) => c.id === l.client_id)
    const ref = { deal_id: l.deal_id, client_id: l.client_id }
    if (l.status === 'Escrow') out.push({ ...base, ...ref, key: `close-${l.id}`, kind: 'Closing', title: `Closing: ${d?.property ?? l.loan_no}`, sub: `${l.loan_no} · ${fmtUsd(l.principal)}`, date: l.close_date, people: owner })
    if (l.status === 'Funded' || l.status === 'Extended') {
      const next = l.payments.filter((p) => p.status !== 'Paid').slice(0, 3)
      for (const p of next) out.push({ ...base, ...ref, key: `pay-${l.id}-${p.id}`, kind: 'Payment due', title: `${client?.name ?? 'Borrower'} payment`, sub: `${l.loan_no} · ${fmtFull(p.interest + p.principal)}${p.status === 'Late' ? ' · late' : ''}`, date: p.due, people: client?.owner ? [client.owner] : owner })
      out.push({ ...base, ...ref, key: `mat-${l.id}`, kind: 'Maturity', title: `Maturity: ${d?.property ?? l.loan_no}`, sub: `${l.loan_no} · ${fmtUsd(l.principal)}`, date: l.maturity, people: owner })
    }
    for (const dr of l.draws) if (dr.status !== 'Funded' && l.status !== 'Paid off') out.push({ ...base, ...ref, key: `draw-${dr.id}`, kind: 'Draw', title: `Draw ${dr.n}: ${dr.line}`, sub: `${l.loan_no} · ${fmtUsd(dr.amount)} · ${dr.status}`, date: dr.target, people: owner })
  }
  for (const d of s.deals) if (d.expected_close && ['Intake', 'Qualified', 'Submitted'].includes(d.stage)) out.push({ ...base, key: `exp-${d.id}`, kind: 'Expected close', title: `Target close: ${d.property}`, sub: `${d.borrower} · ${fmtUsd(d.loan_amount)}`, date: d.expected_close, people: d.assigned_to ? [d.assigned_to] : [], deal_id: d.id })
  const dist = new Map<string, { total: number; partners: Set<string> }>()
  for (const e of s.ledger) if (e.kind === 'Interest distribution' && e.status !== 'Paid') { const x = dist.get(e.date) ?? { total: 0, partners: new Set<string>() }; x.total += e.amount; x.partners.add(e.partner_id); dist.set(e.date, x) }
  for (const [date, x] of dist) out.push({ ...base, key: `dist-${date}`, kind: 'Distribution', title: 'Partner distributions', sub: `${fmtFull(x.total)} to ${x.partners.size} partner${x.partners.size === 1 ? '' : 's'}`, date, people: ['Devin Hunter'] })
  return out.sort((a, b) => `${a.date} ${a.time ?? '00:00'}`.localeCompare(`${b.date} ${b.time ?? '00:00'}`))
}

// ---------------------------------------------------------------- event editor (opened from anywhere through s.planEvent)
export function EventEditor() {
  const s = useStore()
  const d = s.eventDraft
  const editing = !!d?.id && s.events.some((e) => e.id === d.id)
  const [kind, setKind] = useState<EventKind>((d?.kind as EventKind) ?? 'Deliverable')
  const [deliverable, setDeliverable] = useState(d?.deliverable ?? 'Term Sheet')
  const [title, setTitle] = useState(d?.title ?? '')
  const [date, setDate] = useState(d?.date ?? isoDay(3))
  const [time, setTime] = useState(d?.time ?? '')
  const [mins, setMins] = useState(String(d?.mins ?? 30))
  const [people, setPeople] = useState<string[]>(d?.assignees?.length ? d.assignees : [s.user])
  const [dealId, setDealId] = useState(d?.deal_id ?? '')
  const [note, setNote] = useState(d?.note ?? '')
  const admin = useAdmin()
  if (!d) return null
  const prospect = d.prospect_id ? admin.prospects.find((x) => x.id === d.prospect_id) : null
  const deal = s.deals.find((x) => x.id === dealId)
  const linked = d.inbox_id ? `Lead: ${s.inbox.find((i) => i.id === d.inbox_id)?.company || s.inbox.find((i) => i.id === d.inbox_id)?.name}` : d.partner_id ? s.partners.find((p) => p.id === d.partner_id)?.name : d.client_id ? s.clients.find((c) => c.id === d.client_id)?.name : prospect ? `Prospect: ${prospect.company || prospect.name}` : null
  const autoTitle = kind === 'Deliverable' ? `${deliverable}${deal ? `: ${deal.property}` : linked ? `: ${linked.replace(/^(Lead|Prospect): /, '')}` : ''}` : title
  const finalTitle = kind === 'Deliverable' ? autoTitle : title.trim() || autoTitle
  const toggle = (n: string) => setPeople((ps) => (ps.includes(n) ? ps.filter((x) => x !== n) : [...ps, n]))
  const timed = kind !== 'Deliverable' && kind !== 'Deadline'
  const save = () => s.saveEvent({ ...(editing ? { id: d.id } : {}), kind, deliverable: kind === 'Deliverable' ? deliverable : null, title: finalTitle || kind, date, time: timed && time ? time : null, mins: timed && time ? Number(mins) || 30 : null, assignees: people, deal_id: dealId || null, inbox_id: d.inbox_id ?? null, prospect_id: d.prospect_id ?? null, partner_id: d.partner_id ?? null, client_id: d.client_id ?? null, note })
  return (
    <Modal title={editing ? 'Edit calendar item' : 'Add to the calendar'} onClose={s.closeEventEditor}>
      <div className="grid gap-5">
        <div role="radiogroup" aria-label="Kind" className="flex flex-wrap gap-1.5">
          {EVENT_KINDS.map((k) => <button key={k} role="radio" aria-checked={kind === k} onClick={() => setKind(k)} className={cn('flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors', kind === k ? 'border-primary bg-primary/15 text-primary' : 'text-muted-foreground hover:text-foreground')}><span className={cn('size-2 rounded-full', KIND_STYLE[k].dot)} />{k}</button>)}
        </div>
        {kind === 'Deliverable' ? (
          <div><label className={labelCls}>What's needed</label><select value={deliverable} onChange={(e) => setDeliverable(e.target.value)} className={inputCls}>{DELIVERABLES.map((x) => <option key={x}>{x}</option>)}</select></div>
        ) : (
          <div><label className={labelCls}>Title</label><input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={kind === 'Follow-up' ? 'Follow up with...' : kind === 'Call block' ? 'Broker calls' : kind} className={inputCls} /></div>
        )}
        {linked ? <p className="rounded-md bg-muted/60 px-3 py-2 text-sm">Linked to <span className="font-medium">{linked}</span></p> : (
          <div><label className={labelCls}>Deal (optional)</label><select value={dealId} onChange={(e) => setDealId(e.target.value)} className={inputCls}><option value="">Not tied to a deal</option>{s.deals.filter((x) => !['Disqualified', 'Lost'].includes(x.stage)).map((x) => <option key={x.id} value={x.id}>{x.property} · {x.stage}</option>)}</select></div>
        )}
        <div className="grid grid-cols-3 gap-3">
          <div className={cn(timed ? '' : 'col-span-3')}><label className={labelCls}>{timed ? 'Date' : 'Needed by'}</label><input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} /></div>
          {timed && <><div><label className={labelCls}>Time</label><input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={inputCls} /></div><div><label className={labelCls}>Minutes</label><input value={mins} onChange={(e) => setMins(e.target.value)} className={inputCls} /></div></>}
        </div>
        <div>
          <label className={labelCls}>On whose calendar</label>
          <div className="flex flex-wrap gap-1.5">{TEAM_NAMES.map((n) => <button key={n} onClick={() => toggle(n)} aria-pressed={people.includes(n)} className={cn('flex items-center gap-1.5 rounded-full border py-0.5 pl-0.5 pr-2.5 text-xs transition-colors', people.includes(n) ? 'border-primary bg-primary/15 font-medium text-foreground' : 'text-muted-foreground hover:text-foreground')}><Avatar name={n} className="size-5 text-[9px]" />{n}</button>)}</div>
        </div>
        <div><label className={labelCls}>Note</label><textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} className={cn(inputCls, 'h-auto py-2')} /></div>
        <p className="text-xs text-muted-foreground">Saves as <span className="font-medium text-foreground">{finalTitle || kind}</span>{people.length ? ` on ${people.join(', ')}'s calendar${people.length > 1 ? 's' : ''}` : ''}.</p>
        <div className="flex items-center gap-2">
          {editing && <Btn variant="ghost" onClick={() => s.removeEvent(d.id!)}><Trash2 />Delete</Btn>}
          <span className="ml-auto" />
          <Btn onClick={s.closeEventEditor}>Cancel</Btn>
          <Btn variant="primary" disabled={!people.length || !date} onClick={save}><CalendarPlus />{editing ? 'Save' : 'Add'}</Btn>
        </div>
      </div>
    </Modal>
  )
}

// ---------------------------------------------------------------- small pieces reused on cards and records
export function DueChip({ event, className }: { event: CalEvent; className?: string }) {
  const h = heatOf(event.date)
  const d = daysUntil(event.date)
  return (
    <span className={cn('flex w-full items-start gap-1.5 rounded-md border px-1.5 py-1 text-[11px] font-medium leading-tight', HEAT_STYLE[h].chip, className)} title={`${event.title} · ${event.assignees.join(', ')}`}>
      {h === 'hot' || h === 'due' || h === 'late' ? <Flame className="mt-px size-3 shrink-0" /> : <Clock className="mt-px size-3 shrink-0" />}
      <span className="min-w-0 flex-1">{event.deliverable ?? event.title.split(':')[0]} needed by {fmtDay(event.date)}</span>
      <span className="shrink-0 whitespace-nowrap font-semibold">{HEAT_STYLE[h].label(d)}</span>
    </span>
  )
}

function ItemChip({ it, onOpen, compact }: { it: CalItem; onOpen: (it: CalItem) => void; compact?: boolean }) {
  const drag = it.event && !it.done ? { draggable: true, onDragStart: (e: DragEvent) => e.dataTransfer.setData('text/event', it.event!.id) } : {}
  const heat = (it.kind === 'Deliverable' || it.kind === 'Deadline') && !it.done ? heatOf(it.date) : null
  return (
    <button {...drag} onClick={(e) => { e.stopPropagation(); onOpen(it) }} title={`${it.title}${it.sub ? ` · ${it.sub}` : ''}${it.people.length ? ` · ${it.people.join(', ')}` : ''}`} className={cn('flex w-full min-w-0 items-center gap-1.5 rounded-md border px-1.5 text-left text-[11px] leading-5 transition-colors hover:brightness-95', KIND_STYLE[it.kind].chip, it.done && 'line-through opacity-50', heat && (heat === 'hot' || heat === 'due' || heat === 'late') && 'ring-1 ring-[#d2452c]/60')}>
      {!compact && <span className={cn('size-1.5 shrink-0 rounded-full', KIND_STYLE[it.kind].dot)} />}
      {it.time && <span className="shrink-0 tabular-nums opacity-75">{fmtTime(it.time)}</span>}
      <span className="truncate">{it.title}</span>
    </button>
  )
}

// ---------------------------------------------------------------- the page
type Mode = 'month' | 'week' | 'agenda'

export function CalendarPage() {
  const s = useStore()
  const a = useAdmin()
  const [who, setWho] = useState<string>(s.user)
  const [mode, setMode] = useState<Mode>('month')
  const [anchor, setAnchor] = useState(isoDay(0))
  const [selected, setSelected] = useState(isoDay(0))
  const [hidden, setHidden] = useState<Set<ItemKind>>(new Set())
  const [prospect, setProspect] = useState<string | null>(null)
  const [peek, setPeek] = useState<CalItem | null>(null)

  const all = useMemo(() => collectItems(s, a.blocks), [s, a.blocks])
  const items = all.filter((it) => (who === 'All' || it.people.includes(who)) && !hidden.has(it.kind))
  const on = (iso: string) => items.filter((it) => it.date === iso)
  const todayIso = isoDay(0)

  const open = (it: CalItem) => {
    if (it.event) return setPeek(it)
    if (it.prospect_id) return setProspect(it.prospect_id)
    if (it.deal_id && (it.kind === 'Task' || it.kind === 'Expected close')) return s.openDeal(it.deal_id)
    if (it.client_id) return s.openClient(it.client_id)
    if (it.key.startsWith('block-')) { s.setView('prospecting'); a.setProspectTab('blocks'); return }
    if (it.kind === 'Distribution') return s.setView('partners')
    setPeek(it)
  }
  const drop = (iso: string) => (e: DragEvent) => { const id = e.dataTransfer.getData('text/event'); if (id) { e.preventDefault(); s.moveEvent(id, iso); s.notify(`Moved to ${fmtDay(iso, { weekday: 'short', month: 'short', day: 'numeric' })}`) } }
  const allow = (e: DragEvent) => { if (e.dataTransfer.types.includes('text/event')) e.preventDefault() }
  const plan = (date: string) => s.planEvent({ kind: 'Deliverable', date, assignees: who === 'All' ? [s.user] : [who] })

  const shift = (n: number) => {
    const d = new Date(`${anchor}T12:00:00`)
    if (mode === 'month') d.setMonth(d.getMonth() + n)
    else d.setDate(d.getDate() + n * 7)
    const iso = d.toISOString().slice(0, 10)
    setAnchor(iso)
  }
  const monthStart = `${anchor.slice(0, 7)}-01`
  const gridStart = mondayOf(monthStart)
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i))
  const weekStart = mondayOf(anchor)
  const week = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))
  const heading = mode === 'month' ? fmtDay(monthStart, { month: 'long', year: 'numeric' }) : mode === 'week' ? `${fmtDay(weekStart)} to ${fmtDay(addDays(weekStart, 6), { month: 'short', day: 'numeric', year: 'numeric' })}` : 'Next 30 days'

  const deadlines = all.filter((it) => (it.kind === 'Deliverable' || it.kind === 'Deadline') && !it.done && (who === 'All' || it.people.includes(who))).sort((x, y) => x.date.localeCompare(y.date))
  const mineToday = all.filter((it) => it.date === todayIso && it.people.includes(s.user) && !it.done).length
  const selectedItems = on(selected)

  return (
    <div>
      <PageHead title="Calendar" desc="Deliverables, follow-ups, call blocks and meetings for the whole team, with closings, payments, draws, maturities and partner distributions added automatically.">
        <Btn variant="primary" onClick={() => plan(selected >= todayIso ? selected : addDays(todayIso, 3))}><CalendarPlus />Add to calendar</Btn>
      </PageHead>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <select aria-label="Whose calendar" value={who} onChange={(e) => setWho(e.target.value)} className={cn(inputCls, 'w-auto')}>
          <option value={s.user}>My calendar ({s.user})</option>
          <option value="All">Whole team</option>
          {TEAM_NAMES.filter((n) => n !== s.user).map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
        <div className="flex items-center rounded-md border p-0.5">
          {(['month', 'week', 'agenda'] as Mode[]).map((m) => <button key={m} onClick={() => setMode(m)} aria-pressed={mode === m} className={cn('rounded px-3 py-1 text-sm capitalize transition-colors', mode === m ? 'bg-primary/15 font-medium text-primary' : 'text-muted-foreground hover:text-foreground')}>{m}</button>)}
        </div>
        {mode !== 'agenda' && <div className="flex items-center gap-1"><Btn size="icon" variant="ghost" onClick={() => shift(-1)} aria-label="Previous"><ChevronLeft /></Btn><Btn size="sm" onClick={() => { setAnchor(todayIso); setSelected(todayIso) }}>Today</Btn><Btn size="icon" variant="ghost" onClick={() => shift(1)} aria-label="Next"><ChevronRight /></Btn></div>}
        <h2 className="text-base font-semibold">{heading}</h2>
        <span className="ml-auto text-xs text-muted-foreground">{mineToday ? `${mineToday} item${mineToday === 1 ? '' : 's'} on your calendar today` : 'Nothing else on your calendar today'}</span>
      </div>
      <div className="mb-4 flex flex-wrap gap-1.5">
        {([...EVENT_KINDS, ...AUTO_KINDS] as ItemKind[]).map((k) => {
          const off = hidden.has(k)
          return <button key={k} onClick={() => setHidden((h) => { const n = new Set(h); if (off) n.delete(k); else n.add(k); return n })} aria-pressed={!off} className={cn('flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs transition-colors', off ? 'text-muted-foreground/60 line-through' : 'text-foreground/80 hover:border-primary/40')}><span className={cn('size-2 rounded-full', KIND_STYLE[k].dot, off && 'opacity-30')} />{k}</button>
        })}
      </div>

      <div className="grid gap-5 2xl:grid-cols-[1fr_340px]">
        <Card className="overflow-hidden">
          {mode === 'month' && (
            <div>
              <div className="grid grid-cols-7 border-b text-xs text-muted-foreground">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <div key={d} className="px-2 py-2">{d}</div>)}</div>
              <div className="grid grid-cols-7">
                {days.map((iso, i) => {
                  const list = on(iso)
                  const inMonth = iso.slice(0, 7) === anchor.slice(0, 7)
                  return (
                    <div key={iso} onClick={() => setSelected(iso)} onDoubleClick={() => plan(iso)} onDragOver={allow} onDrop={drop(iso)} className={cn('min-h-[112px] cursor-pointer border-b p-1.5 transition-colors', i % 7 !== 6 && 'border-r', !inMonth && 'bg-muted/40', selected === iso && 'bg-primary/[0.07]', 'hover:bg-accent/40')}>
                      <div className="mb-1 flex items-center justify-between px-0.5">
                        <span className={cn('flex size-6 items-center justify-center rounded-full text-xs tabular-nums', iso === todayIso ? 'bg-primary font-semibold text-primary-foreground' : inMonth ? 'text-foreground' : 'text-muted-foreground/60')}>{Number(iso.slice(8))}</span>
                        {list.some((x) => (x.kind === 'Deliverable' || x.kind === 'Deadline') && !x.done) && <Flame className={cn('size-3.5', iso < todayIso ? 'text-[#b3261e]' : 'text-[#e07b39]')} />}
                      </div>
                      <div className="grid gap-0.5">
                        {list.slice(0, 3).map((it) => <ItemChip key={it.key} it={it} onOpen={open} />)}
                        {list.length > 3 && <span className="px-1 text-[11px] text-muted-foreground">+{list.length - 3} more</span>}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {mode === 'week' && (
            <div className="overflow-x-auto">
              <div className="grid min-w-[760px] grid-cols-[56px_repeat(7,1fr)]">
                <div className="border-b" />
                {week.map((iso) => <button key={iso} onClick={() => setSelected(iso)} className={cn('border-b border-l px-2 py-2 text-left text-xs', iso === todayIso ? 'text-primary' : 'text-muted-foreground')}><span className="block">{fmtDay(iso, { weekday: 'short' })}</span><span className={cn('text-lg font-semibold tabular-nums', iso === todayIso ? 'text-primary' : 'text-foreground')}>{Number(iso.slice(8))}</span></button>)}
                <div className="border-b px-1 py-1.5 text-[10px] text-muted-foreground">Due / all day</div>
                {week.map((iso) => <div key={iso} onDragOver={allow} onDrop={drop(iso)} onDoubleClick={() => plan(iso)} className="grid content-start gap-0.5 border-b border-l p-1">{on(iso).filter((it) => !it.time).map((it) => <ItemChip key={it.key} it={it} onOpen={open} />)}</div>)}
                <div className="relative">{Array.from({ length: 12 }, (_, h) => <div key={h} className="h-12 border-b pr-1.5 pt-0.5 text-right text-[10px] text-muted-foreground">{fmtTime(`${h + 7}:00`)}</div>)}</div>
                {week.map((iso) => (
                  <div key={iso} onDragOver={allow} onDrop={drop(iso)} className={cn('relative border-l', iso === todayIso && 'bg-primary/[0.04]')}>
                    {Array.from({ length: 12 }, (_, h) => <div key={h} className="h-12 border-b" />)}
                    {on(iso).filter((it) => it.time).map((it) => {
                      const [h, m] = it.time!.split(':').map(Number)
                      const top = Math.max(0, (h - 7) * 48 + (m / 60) * 48)
                      const height = Math.max(22, ((it.mins ?? 30) / 60) * 48 - 2)
                      return (
                        <button key={it.key} draggable={!!it.event} onDragStart={(e) => it.event && e.dataTransfer.setData('text/event', it.event.id)} onClick={() => open(it)} style={{ top, height }} className={cn('absolute inset-x-1 overflow-hidden rounded-md border px-1.5 py-0.5 text-left text-[11px] leading-tight', KIND_STYLE[it.kind].chip, it.done && 'opacity-50')}>
                          <span className="block font-medium">{fmtTime(it.time)} {it.title}</span>
                          <span className="block truncate opacity-75">{it.people.join(', ')}</span>
                        </button>
                      )
                    })}
                  </div>
                ))}
              </div>
            </div>
          )}

          {mode === 'agenda' && (
            <div className="divide-y">
              {Array.from({ length: 30 }, (_, i) => addDays(todayIso, i)).map((iso) => ({ iso, list: on(iso) })).filter((x) => x.list.length).map(({ iso, list }) => (
                <div key={iso} className="grid gap-2 p-4 sm:grid-cols-[120px_1fr]">
                  <p className="text-sm"><span className="font-semibold">{fmtDay(iso, { weekday: 'short' })}</span><span className="ml-1.5 text-muted-foreground">{fmtDay(iso)}</span>{iso === todayIso && <Badge tone="gold" className="ml-2">Today</Badge>}</p>
                  <ul className="grid gap-1.5">{list.map((it) => <AgendaRow key={it.key} it={it} onOpen={open} />)}</ul>
                </div>
              ))}
              {!items.some((it) => it.date >= todayIso && it.date <= addDays(todayIso, 29)) && <Empty>Nothing in the next 30 days.</Empty>}
            </div>
          )}
        </Card>

        <div className="grid content-start gap-5 lg:grid-cols-2 2xl:grid-cols-1">
          <Card>
            <CardHead title={fmtDay(selected, { weekday: 'long', month: 'long', day: 'numeric' })} desc={selected === todayIso ? 'Today' : daysUntil(selected) > 0 ? `In ${daysUntil(selected)} days` : `${-daysUntil(selected)} days ago`} action={<Btn size="sm" onClick={() => plan(selected)}><CalendarPlus />Add</Btn>} />
            <ul className="grid gap-1.5 p-4">
              {selectedItems.map((it) => <AgendaRow key={it.key} it={it} onOpen={open} />)}
              {selectedItems.length === 0 && <li className="py-2 text-sm text-muted-foreground">Nothing scheduled. Double-click a day to add something.</li>}
            </ul>
          </Card>
          <Card>
            <CardHead title={<span className="flex items-center gap-2"><Flame className="size-4 text-[#e07b39]" />Deliverables due</span>} desc={who === 'All' ? 'Everyone' : who} />
            <ul className="grid gap-2 p-4">
              {deadlines.slice(0, 8).map((it) => (
                <li key={it.key}>
                  <button onClick={() => (it.deal_id ? s.openDeal(it.deal_id, it.event?.deliverable?.includes('Term') ? 'termsheet' : it.event?.deliverable?.includes('Soft') ? 'softquote' : 'overview') : open(it))} className="w-full rounded-lg border p-2.5 text-left transition-colors hover:border-primary/40">
                    <p className="truncate text-sm font-medium">{it.title}</p>
                    {it.event && <DueChip event={it.event} className="mt-1" />}
                    <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><Users className="size-3" />{it.people.join(', ')}</p>
                  </button>
                </li>
              ))}
              {deadlines.length === 0 && <li className="text-sm text-muted-foreground">No open deliverables.</li>}
            </ul>
          </Card>
        </div>
      </div>

      {peek && <PeekModal it={peek} onClose={() => setPeek(null)} />}
      {prospect && <ProspectRecord id={prospect} onClose={() => setProspect(null)} />}
    </div>
  )
}

function AgendaRow({ it, onOpen }: { it: CalItem; onOpen: (it: CalItem) => void }) {
  return (
    <li>
      <button onClick={() => onOpen(it)} className={cn('flex w-full items-start gap-2.5 rounded-md px-2 py-1.5 text-left hover:bg-accent', it.done && 'opacity-55')}>
        <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', KIND_STYLE[it.kind].dot)} />
        <span className="min-w-0 flex-1">
          <span className={cn('block truncate text-sm font-medium', it.done && 'line-through')}>{it.title}</span>
          <span className="block truncate text-xs text-muted-foreground">{[it.time && `${fmtTime(it.time)}${it.mins ? ` · ${it.mins} min` : ''}`, it.sub, it.people.join(', ')].filter(Boolean).join(' · ')}</span>
        </span>
        <span className="shrink-0 text-[10px] uppercase tracking-wide text-muted-foreground">{it.kind}</span>
      </button>
    </li>
  )
}

function PeekModal({ it, onClose }: { it: CalItem; onClose: () => void }) {
  const s = useStore()
  const e = it.event
  return (
    <Modal title={it.title} onClose={onClose}>
      <div className="grid gap-3 text-sm">
        <p className="flex flex-wrap items-center gap-2"><span className={cn('rounded-md border px-2 py-0.5 text-xs', KIND_STYLE[it.kind].chip)}>{it.kind}</span>{e && (e.kind === 'Deliverable' || e.kind === 'Deadline') && !e.done && <DueChip event={e} />}{it.done && <Badge tone="green"><Check />Done</Badge>}</p>
        <p className="flex items-center gap-2 text-muted-foreground"><CalendarDays className="size-4" />{fmtDay(it.date, { weekday: 'long', month: 'long', day: 'numeric' })}{it.time && ` · ${fmtTime(it.time)}${it.mins ? `, ${it.mins} min` : ''}`}</p>
        {it.sub && <p>{it.sub}</p>}
        {it.people.length > 0 && <div className="flex flex-wrap gap-1.5">{it.people.map((p) => <span key={p} className="flex items-center gap-1.5 rounded-full border py-0.5 pl-0.5 pr-2.5 text-xs"><Avatar name={p} className="size-5 text-[9px]" />{p}</span>)}</div>}
        {e?.note && <p className="rounded-md bg-muted/60 p-3 text-muted-foreground">{e.note}</p>}
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {it.deal_id && <Btn onClick={() => { onClose(); s.openDeal(it.deal_id!, e?.deliverable?.includes('Term') ? 'termsheet' : e?.deliverable?.includes('Soft') ? 'softquote' : 'overview') }}>Open the deal</Btn>}
          {it.inbox_id && <Btn onClick={() => { onClose(); s.setView('inbox') }}>Open the lead</Btn>}
          {it.partner_id && <Btn onClick={() => { onClose(); s.openPartner(it.partner_id!) }}>Open the partner</Btn>}
          {it.client_id && <Btn onClick={() => { onClose(); s.openClient(it.client_id!) }}>Open the client</Btn>}
          <span className="ml-auto" />
          {e && <Btn onClick={() => { onClose(); s.planEvent(e) }}>Edit</Btn>}
          {e && <Btn variant="primary" onClick={() => { s.toggleEvent(e.id); onClose(); s.notify(e.done ? 'Reopened' : 'Marked done') }}><Check />{e.done ? 'Reopen' : 'Mark done'}</Btn>}
        </div>
      </div>
    </Modal>
  )
}

// ---------------------------------------------------------------- the schedule of one record (a deal, lead, partner, client or prospect)
type Ref = Partial<Pick<CalEvent, 'deal_id' | 'inbox_id' | 'partner_id' | 'client_id' | 'prospect_id'>>
export function ScheduleCard({ refTo, label, quick, defaultPeople }: { refTo: Ref; label: string; quick: { text: string; draft: Partial<CalEvent> }[]; defaultPeople?: string[] }) {
  const s = useStore()
  const [showDone, setShowDone] = useState(false)
  const match = (e: CalEvent) => (Object.keys(refTo) as (keyof Ref)[]).every((k) => e[k] === refTo[k])
  const list = s.events.filter(match).sort((a, b) => `${a.date} ${a.time ?? ''}`.localeCompare(`${b.date} ${b.time ?? ''}`))
  const open = list.filter((e) => !e.done)
  const done = list.filter((e) => e.done)
  const people = defaultPeople?.length ? defaultPeople : [s.user]
  return (
    <Card>
      <CardHead title={<span className="flex items-center gap-2"><CalendarDays className="size-4 text-primary" />Calendar</span>} desc={`Deadlines and follow-ups for ${label}`} />
      <div className="grid gap-3 p-6 pt-4">
        <div className="flex flex-wrap gap-1.5">
          {quick.map((q) => <button key={q.text} onClick={() => s.planEvent({ assignees: people, ...q.draft, ...refTo })} className="flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-primary hover:text-primary"><CalendarPlus className="size-3" />{q.text}</button>)}
        </div>
        <ul className="grid gap-2">
          {open.map((e) => <ScheduleRow key={e.id} e={e} />)}
          {open.length === 0 && <li className="text-sm text-muted-foreground">Nothing scheduled.</li>}
          {done.length > 0 && <li><button onClick={() => setShowDone(!showDone)} className="text-xs text-muted-foreground hover:text-foreground">{done.length} done {showDone ? '(hide)' : '(show)'}</button></li>}
          {showDone && done.map((e) => <ScheduleRow key={e.id} e={e} />)}
        </ul>
      </div>
    </Card>
  )
}

function ScheduleRow({ e }: { e: CalEvent }) {
  const s = useStore()
  const deadline = e.kind === 'Deliverable' || e.kind === 'Deadline'
  return (
    <li className={cn('rounded-lg border p-2.5', e.done && 'opacity-60')}>
      <div className="flex items-start gap-2">
        <button onClick={() => { s.toggleEvent(e.id); s.notify(e.done ? 'Reopened' : `${e.deliverable ?? e.title} marked done`) }} role="checkbox" aria-checked={e.done} aria-label={`Done: ${e.title}`} className={cn('mt-0.5 flex size-[18px] shrink-0 items-center justify-center rounded border transition-colors', e.done ? 'border-primary bg-primary text-primary-foreground' : 'border-input hover:border-primary')}>{e.done && <Check className="size-3" strokeWidth={3} />}</button>
        <button onClick={() => s.planEvent(e)} className="min-w-0 flex-1 text-left">
          <span className={cn('flex items-center gap-1.5 text-sm font-medium', e.done && 'line-through')}><span className={cn('size-2 shrink-0 rounded-full', KIND_STYLE[e.kind].dot)} /><span className="truncate">{e.deliverable ?? e.title}</span></span>
          {deadline && !e.done ? <DueChip event={e} className="mt-1.5" /> : <span className="mt-0.5 block text-xs text-muted-foreground">{fmtDay(e.date, { weekday: 'short', month: 'short', day: 'numeric' })}{e.time && ` · ${fmtTime(e.time)}`}</span>}
          <span className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><Users className="size-3" />{e.assignees.join(', ')}</span>
        </button>
      </div>
    </li>
  )
}
