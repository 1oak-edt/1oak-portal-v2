// NPL Pipeline, Leads inbox, Tasks, and Disqualified & lost: the rest of the live portal's pages, in REcap+'s style.
import { useMemo, useState } from 'react'
import { DndContext, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { ArrowRightLeft, CalendarPlus, Check, FolderOpen, Mail, Phone, Plus, RotateCcw } from 'lucide-react'
import { INBOX_STATUSES, NPL_LIENS, NPL_LOAN_STATUSES, NPL_STAGES, TEAM_NAMES, fmtDate, fmtUsd, heatOf, packageStats, timeAgo, type Deal, type InboxLead, type NplDeal, type NplStage } from '../data/model'
import { useStore } from '../store'
import { Avatar, Badge, Btn, Card, CardHead, Empty, Modal, PageHead, inputCls, labelCls } from '../ui'
import { NewDealModal, num } from '../shell'
import { cn } from '@/lib/utils'
import { DueChip, HEAT_STYLE, dueFor } from './calendar'
import { PackageView } from '../portals/affiliate'

// ---------------------------------------------------------------- NPL pipeline
const NPL_HEX: Record<NplStage, string> = { Intake: 'var(--stage-intake)', Underwriting: 'var(--stage-submitted)', Escrow: 'var(--stage-escrow)', Closed: 'var(--stage-financed)' }
function NoteCard({ n }: { n: NplDeal }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: n.id })
  const discount = n.bid ? (1 - n.bid / n.upb) * 100 : null
  return (
    <div ref={setNodeRef} {...listeners} {...attributes} className={cn('cursor-grab rounded-lg border bg-card p-3 transition-all', isDragging ? 'opacity-40' : 'hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg hover:shadow-black/10')}>
      <p className="truncate text-[13px] font-semibold">{n.property}</p>
      <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{n.seller}</p>
      <p className="mt-1.5 flex items-baseline gap-2"><span className="text-lg font-semibold tabular-nums text-primary">{fmtUsd(n.upb)}</span><span className="text-[11px] text-muted-foreground">UPB{n.bid ? ` · bid ${fmtUsd(n.bid)}` : ''}</span></p>
      <div className="mt-2 flex flex-wrap gap-1"><Badge tone="muted">{n.loan_status}</Badge><Badge tone="muted">{n.lien}</Badge>{discount !== null && <Badge tone="gold">{discount.toFixed(0)}% off UPB</Badge>}</div>
      <div className="mt-2.5 flex items-center justify-between text-xs text-muted-foreground"><span className="truncate">{n.city}, {n.state} · {n.foreclosure}</span><Avatar name={n.assigned_to} className="size-6" /></div>
    </div>
  )
}
function NoteColumn({ stage, notes }: { stage: NplStage; notes: NplDeal[] }) {
  const { setNodeRef, isOver } = useDroppable({ id: stage })
  return (
    <div className="flex min-w-[236px] flex-1 basis-0 flex-col">
      <div className="mb-2 flex items-center gap-2 px-1"><span className="size-2 rounded-full" style={{ background: NPL_HEX[stage] }} /><h3 className="text-[13px] font-semibold">{stage}</h3><span className="text-xs text-muted-foreground">{notes.length}</span><span className="ml-auto text-xs tabular-nums text-muted-foreground">{fmtUsd(notes.reduce((a, n) => a + n.upb, 0))}</span></div>
      <div ref={setNodeRef} className={cn('flex min-h-[180px] flex-1 flex-col gap-2 rounded-xl p-2 ring-2 ring-inset', isOver ? 'bg-primary/10 ring-primary/60' : 'bg-foreground/[0.025] ring-transparent')}>
        {notes.map((n) => <NoteCard key={n.id} n={n} />)}
        {notes.length === 0 && <div className="rounded-lg border border-dashed py-8 text-center text-xs text-muted-foreground">Drop a note here</div>}
      </div>
    </div>
  )
}
function NewNoteModal({ onClose }: { onClose: () => void }) {
  const s = useStore()
  const [f, setF] = useState({ property: '', city: '', state: '', seller: '', upb: '', bid: '', value: '', loan_status: NPL_LOAN_STATUSES[0] as string, lien: NPL_LIENS[0] as string })
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  return (
    <Modal title="New note" onClose={onClose} wide>
      <div className="grid gap-5 sm:grid-cols-2">
        {(['property', 'seller', 'city', 'state', 'upb', 'bid', 'value'] as const).map((k) => <div key={k}><label className={labelCls}>{{ property: 'Property', seller: 'Seller', city: 'City', state: 'State', upb: 'Unpaid principal balance', bid: 'Our bid', value: 'Collateral value' }[k]}</label><input value={f[k]} onChange={set(k)} className={inputCls} /></div>)}
        <div><label className={labelCls}>Loan status</label><select value={f.loan_status} onChange={set('loan_status')} className={inputCls}>{NPL_LOAN_STATUSES.map((x) => <option key={x}>{x}</option>)}</select></div>
        <div><label className={labelCls}>Lien</label><select value={f.lien} onChange={set('lien')} className={inputCls}>{NPL_LIENS.map((x) => <option key={x}>{x}</option>)}</select></div>
        <div className="flex justify-end gap-2 sm:col-span-2"><Btn onClick={onClose}>Cancel</Btn><Btn variant="primary" disabled={!f.property} onClick={() => { s.addNpl({ property: f.property, city: f.city, state: f.state.toUpperCase(), lat: null, lng: null, asset_class: 'Other', seller: f.seller, upb: num(f.upb), bid: f.bid ? num(f.bid) : null, value: num(f.value), loan_status: f.loan_status, lien: f.lien, foreclosure: 'None', stage: 'Intake', assigned_to: s.user, notes: '' }); onClose() }}>Create note</Btn></div>
      </div>
    </Modal>
  )
}
export function NplPage() {
  const s = useStore()
  const [adding, setAdding] = useState(false)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))
  const tracked = s.deals.filter((d) => d.stage === 'NPL Eligibility')
  const onEnd = (e: DragEndEvent) => { if (e.over) s.moveNpl(String(e.active.id), e.over.id as NplStage) }
  return (
    <div>
      <PageHead title="NPL Pipeline" desc="Note takedowns: deals tracked for eligibility, then notes from intake to close."><Btn variant="primary" onClick={() => setAdding(true)}><Plus />New note</Btn></PageHead>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[['Notes in pipeline', String(s.npl.filter((n) => n.stage !== 'Closed').length), 'Intake to escrow'], ['UPB under review', fmtUsd(s.npl.filter((n) => n.stage !== 'Closed').reduce((a, n) => a + n.upb, 0)), 'Unpaid principal'], ['Bids out', fmtUsd(s.npl.reduce((a, n) => a + (n.bid ?? 0), 0)), `${s.npl.filter((n) => n.bid).length} notes priced`], ['Tracked deals', String(tracked.length), 'Watching for eligibility']].map(([l, v, sub]) => <Card key={l} className="px-4 py-3.5"><p className="text-xs text-muted-foreground">{l}</p><p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight">{v}</p><p className="mt-0.5 text-xs text-muted-foreground">{sub}</p></Card>)}
      </div>
      <DndContext sensors={sensors} onDragEnd={onEnd}>
        <div className="-mx-4 mt-5 overflow-x-auto px-4 pb-4 lg:-mx-8 lg:px-8 2xl:-mx-10 2xl:px-10">
          <div className="flex min-w-[1240px] gap-3">
            <div className="flex min-w-[236px] flex-1 basis-0 flex-col">
              <div className="mb-2 flex items-center gap-2 px-1"><span className="size-2 rounded-full bg-violet-500" /><h3 className="text-[13px] font-semibold">Tracked</h3><span className="text-xs text-muted-foreground">{tracked.length}</span></div>
              <div className="flex min-h-[180px] flex-1 flex-col gap-2 rounded-xl bg-violet-500/[0.05] p-2">
                {tracked.map((d) => (
                  <div key={d.id} className="rounded-lg border border-violet-500/30 bg-card p-3">
                    <button onClick={() => s.openDeal(d.id)} className="block w-full text-left"><p className="truncate text-[13px] font-semibold">{d.property}</p><p className="truncate text-[11px] text-muted-foreground">{d.borrower}</p><p className="mt-1 text-lg font-semibold tabular-nums text-primary">{fmtUsd(d.loan_amount)}</p></button>
                    <Btn size="sm" className="mt-2 w-full" onClick={() => s.convertToNpl(d.id)}><ArrowRightLeft />Convert to note</Btn>
                  </div>
                ))}
                {tracked.length === 0 && <p className="px-2 py-8 text-center text-xs text-muted-foreground">Use "Track for NPL eligibility" on any deal card.</p>}
              </div>
            </div>
            {NPL_STAGES.map((st) => <NoteColumn key={st} stage={st} notes={s.npl.filter((n) => n.stage === st)} />)}
          </div>
        </div>
      </DndContext>
      {adding && <NewNoteModal onClose={() => setAdding(false)} />}
    </div>
  )
}

// ---------------------------------------------------------------- leads inbox
export function InboxPage() {
  const s = useStore()
  const [status, setStatus] = useState<string>('Open')
  const [converting, setConverting] = useState<InboxLead | null>(null)
  const [reviewing, setReviewing] = useState<InboxLead | null>(null)
  const convSub = converting?.submission_id ? s.submissions.find((x) => x.id === converting.submission_id) : null
  const revSub = reviewing?.submission_id ? s.submissions.find((x) => x.id === reviewing.submission_id) : null
  const rows = s.inbox.filter((i) => status === 'All' || (status === 'Open' ? ['New', 'Contacted', 'Reviewed'].includes(i.status) : i.status === status))
  const tone = (st: string) => (st === 'New' ? 'gold' : st === 'Converted' ? 'green' : st === 'Spam' ? 'muted' : 'outline') as 'gold'
  return (
    <div>
      <PageHead title="Leads inbox" desc="Deal requests from the website, Meta lead ads, affiliates and client portals. Convert a good one into a deal at Intake.">
        <select value={status} onChange={(e) => setStatus(e.target.value)} className={cn(inputCls, 'w-auto')} aria-label="Status"><option value="Open">Open</option><option value="All">All</option>{INBOX_STATUSES.map((x) => <option key={x}>{x}</option>)}</select>
      </PageHead>
      {rows.length ? (
        <div className="grid gap-3">
          {rows.map((i) => {
            const aff = s.affiliates.find((a) => a.id === i.affiliate_id)
            const due = i.status !== 'Converted' ? dueFor(s, { inbox_id: i.id }) : null
            const heat = due ? heatOf(due.date) : null
            return (
              <Card key={i.id} className={cn('p-4', i.status === 'New' && 'border-primary/40', heat && HEAT_STYLE[heat].card)}>
                <div className="flex flex-wrap items-start gap-5">
                  <Avatar name={i.name} className="size-10 text-xs" />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 font-medium">{i.name}{i.company && <span className="text-sm font-normal text-muted-foreground">· {i.company}</span>}<Badge tone={tone(i.status)}>{i.status}</Badge><Badge tone="muted">{aff ? `${i.source}: ${aff.company}` : i.source}</Badge></p>
                    <p className="mt-1 text-sm"><span className="font-semibold text-primary">{fmtUsd(i.loan_amount)}</span> · {i.loan_type} · {i.asset_class} · {i.city}, {i.state}</p>
                    {i.message && <p className="mt-1.5 text-sm text-foreground/80">"{i.message}"</p>}
                    {due && <DueChip event={due} className="mt-2 w-auto max-w-md" />}
                    {(() => { const sub = i.submission_id ? s.submissions.find((x) => x.id === i.submission_id) : null; if (!sub) return null; const st = packageStats(sub); return (
                      <button onClick={() => setReviewing(i)} className="mt-2.5 flex w-full max-w-xl flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg border border-primary/40 bg-primary/[0.07] px-3 py-2 text-left text-xs transition-colors hover:bg-primary/[0.12]">
                        <span className="flex items-center gap-1.5 font-semibold text-primary"><FolderOpen className="size-3.5" />Deal package {sub.ref}</span>
                        <span className={st.coreProvided === st.coreTotal ? 'text-emerald-oak' : 'text-muted-foreground'}>{st.coreProvided}/{st.coreTotal} core docs</span>
                        <span className="text-muted-foreground">{st.provided}/{st.total} items · {st.explained} explained</span>
                        <span className={st.su.balanced ? 'text-emerald-oak' : 'text-primary'}>S&U {st.su.balanced ? 'balanced' : 'not balanced'}</span>
                        <span className="ml-auto font-medium text-primary">Review package</span>
                      </button>) })()}
                    <p className="mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground"><a href={`mailto:${i.email}`} className="inline-flex items-center gap-1 hover:text-primary"><Mail className="size-3.5" />{i.email}</a><span className="inline-flex items-center gap-1"><Phone className="size-3.5" />{i.phone}</span><span>{timeAgo(i.at)}</span></p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select value={i.assignee ?? ''} onChange={(e) => s.updateInbox(i.id, { assignee: e.target.value || null })} aria-label="Assignee" className={cn(inputCls, 'h-8 w-36 text-xs')}><option value="">Unassigned</option>{TEAM_NAMES.map((m) => <option key={m}>{m}</option>)}</select>
                    <select value={i.status} onChange={(e) => s.updateInbox(i.id, { status: e.target.value as InboxLead['status'] })} aria-label="Status" className={cn(inputCls, 'h-8 w-32 text-xs')}>{INBOX_STATUSES.map((x) => <option key={x}>{x}</option>)}</select>
                    {i.status !== 'Converted' && <Btn size="sm" onClick={() => s.planEvent({ kind: 'Deliverable', deliverable: 'Soft Quote', inbox_id: i.id, assignees: ['Charlie Thomas', 'Devin Hunter'] })}><CalendarPlus />Set deadline</Btn>}
                    {i.status !== 'Converted' && <Btn size="sm" variant="primary" onClick={() => setConverting(i)}>Convert to deal</Btn>}
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      ) : <Empty>No leads in this view.</Empty>}
      {reviewing && revSub && (
        <Modal xl title={`Deal package ${revSub.ref}`} onClose={() => setReviewing(null)}>
          <PackageView sub={revSub} mode="team" />
          {reviewing.status !== 'Converted' && <div className="sticky bottom-0 -mx-6 -mb-6 mt-4 flex items-center justify-end gap-2 border-t bg-popover/95 px-6 py-3 backdrop-blur"><p className="mr-auto text-xs text-muted-foreground">Converting opens an Intake deal with this package's files in its Data Room and its sources & uses on the record.</p><Btn onClick={() => setReviewing(null)}>Close</Btn><Btn variant="primary" onClick={() => { setConverting(reviewing); setReviewing(null) }}>Convert to deal</Btn></div>}
        </Modal>
      )}
      {converting && <NewDealModal seed={{ ...(convSub ? { property: convSub.property.address, purchase_price: convSub.request.purchase_price || null, value: convSub.request.as_is_value || convSub.request.purchase_price } : {}), borrower: converting.company || converting.name, contact_name: converting.name, contact_email: converting.email, contact_phone: converting.phone, city: converting.city, state: converting.state, asset_class: converting.asset_class, loan_type: converting.loan_type, loan_amount: converting.loan_amount, affiliate_id: converting.affiliate_id, source: converting.source === 'Affiliate' ? 'Affiliate' : converting.source, summary: convSub ? convSub.narrative : converting.message, ...(convSub ? {} : { property: '' }) }} onCreated={(d) => { s.relinkLeadEvents(converting.id, d.id); s.carryPackage(converting.id, d) }} onClose={() => { s.updateInbox(converting.id, { status: 'Converted' }); setConverting(null) }} />}
    </div>
  )
}

// ---------------------------------------------------------------- tasks
export function TasksPage() {
  const s = useStore()
  const [who, setWho] = useState(s.user)
  const [title, setTitle] = useState('')
  const list = s.tasks.filter((t) => who === 'All' || t.assignee === who).sort((a, b) => (a.status === b.status ? (a.due ?? '9').localeCompare(b.due ?? '9') : a.status === 'Open' ? -1 : 1))
  const today = new Date().toISOString().slice(0, 10)
  return (
    <div>
      <PageHead title="Tasks" desc="Everything assigned across deals, partners and loan files.">
        <select value={who} onChange={(e) => setWho(e.target.value)} className={cn(inputCls, 'w-auto')} aria-label="Assignee"><option value="All">Everyone</option>{TEAM_NAMES.map((m) => <option key={m}>{m}</option>)}</select>
      </PageHead>
      <Card>
        <form onSubmit={(e) => { e.preventDefault(); if (title.trim()) { s.addTask({ title: title.trim(), deal_id: null, assignee: who === 'All' ? s.user : who }); setTitle('') } }} className="flex gap-2 border-b p-4">
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Add a task" className={inputCls} aria-label="New task" /><Btn type="submit" variant="primary"><Plus />Add</Btn>
        </form>
        <ul className="divide-y">
          {list.map((t) => {
            const d = s.deals.find((x) => x.id === t.deal_id)
            const late = t.status === 'Open' && t.due && t.due < today
            return (
              <li key={t.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                <button onClick={() => s.toggleTask(t.id)} role="checkbox" aria-checked={t.status === 'Done'} aria-label={t.title} className={cn('flex size-[18px] shrink-0 items-center justify-center rounded border', t.status === 'Done' ? 'border-primary bg-primary text-primary-foreground' : 'border-input hover:border-primary')}>{t.status === 'Done' && <Check className="size-3" strokeWidth={3} />}</button>
                <span className={cn('min-w-0 flex-1', t.status === 'Done' && 'text-muted-foreground line-through')}>{t.title}{d && <button onClick={() => s.openDeal(d.id)} className="ml-2 text-xs text-muted-foreground hover:text-primary">{d.property}</button>}</span>
                {t.due && <span className={cn('text-xs', late ? 'font-medium text-red-600 dark:text-red-300' : 'text-muted-foreground')}>{late ? 'Overdue · ' : 'Due '}{fmtDate(t.due)}</span>}
                {t.assignee && <Avatar name={t.assignee} />}
              </li>
            )
          })}
          {list.length === 0 && <li className="p-6"><Empty>No tasks here.</Empty></li>}
        </ul>
      </Card>
    </div>
  )
}

// ---------------------------------------------------------------- disqualified and lost
export function LostPage() {
  const s = useStore()
  const rows = useMemo(() => s.deals.filter((d) => d.stage === 'Disqualified' || d.stage === 'Lost').sort((a, b) => b.stage_changed_at.localeCompare(a.stage_changed_at)), [s.deals])
  const Row = ({ d }: { d: Deal }) => (
    <tr className="hover:bg-accent/50">
      <td className="px-6 py-3"><button onClick={() => s.openDeal(d.id)} className="font-medium hover:text-primary">{d.property}</button><span className="block text-xs text-muted-foreground">{d.borrower} · {d.city}, {d.state}</span></td>
      <td className="px-3 py-3 tabular-nums">{fmtUsd(d.loan_amount)}</td>
      <td className="px-3 py-3"><Badge tone={d.stage === 'Lost' ? 'red' : 'gold'}>{d.stage}</Badge></td>
      <td className="max-w-72 px-3 py-3 text-muted-foreground">{d.lost_reason}</td>
      <td className="px-3 py-3 text-xs text-muted-foreground">from {d.prior_stage} · {timeAgo(d.stage_changed_at)}</td>
      <td className="pr-4 text-right"><Btn size="sm" variant="ghost" onClick={() => s.reactivate(d.id)}><RotateCcw />Reactivate</Btn></td>
    </tr>
  )
  return (
    <div>
      <PageHead title="Disqualified & lost" desc="Deals that left the pipeline, with the reason. Reactivate one to send it back to its last stage." />
      {rows.length ? <Card className="overflow-x-auto"><table className="w-full min-w-[820px] text-sm"><thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="px-6 py-2.5 font-medium">Deal</th><th className="px-3 py-2.5 font-medium">Loan</th><th className="px-3 py-2.5 font-medium">Outcome</th><th className="px-3 py-2.5 font-medium">Reason</th><th className="px-3 py-2.5 font-medium">When</th><th /></tr></thead><tbody className="divide-y">{rows.map((d) => <Row key={d.id} d={d} />)}</tbody></table></Card> : <Empty>Nothing disqualified or lost.</Empty>}
      <Card className="mt-4"><CardHead title="Why deals leave" desc="Reasons recorded so far" /><div className="flex flex-wrap gap-2 p-6">{[...new Set(rows.map((d) => d.lost_reason).filter(Boolean))].map((r) => <Badge key={r} tone="outline">{r}</Badge>)}</div></Card>
    </div>
  )
}
