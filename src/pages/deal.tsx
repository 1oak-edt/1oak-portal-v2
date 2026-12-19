// The deal record: a full-screen view with the live portal's tabs (Overview, Data Room, Valuation & Underwriting,
// Soft Quote, Term Sheet, Escrow Checklist) plus the new Capital Stack tab where partners are allocated and the deal
// is shared into partner opportunity streams.
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { ArrowRight, Briefcase, Check, FileText, Folder, Handshake, Plus, Sparkles, Trash2, Upload, X } from 'lucide-react'
import { ACTIVE_STAGES, ASSET_CLASSES, DEAL_TABS, DEAL_TAB_LABELS, DOC_CATEGORIES, EXIT_STRATEGIES, LOAN_TYPES, PARTICIPATION_STATUSES, TEAM_NAMES, fmtDate, fmtFull, fmtPct, fmtUsd, ltv, timeAgo, type Deal, type ParticipationStatus, type Stage } from '../data/model'
import { dealCapital, loanFor, useStore } from '../store'
import { Avatar, Badge, Btn, Card, CardHead, Empty, Modal, inputCls, labelCls } from '../ui'
import { Facts, ReasonDialog, num } from '../shell'
import { cn } from '@/lib/utils'
import { DueChip, ScheduleCard, dueFor } from './calendar'
import { SourcesUsesCard } from './sourcesUses'
import { ConfidenceChip, GradeRing, MemoModal, useDealMemo } from '../portals/memo'
import { InternalMemo } from '../portals/internalMemo'
import { FullOverviewForm, SoftQuotePane, TermSheetPane, UnderwritingPane } from '../orig/RecordTabs'

const STATUS_TONE: Record<ParticipationStatus, 'gold' | 'green' | 'muted' | 'outline' | 'default'> = { Indicated: 'gold', Committed: 'default', Funded: 'green', Repaid: 'muted', Declined: 'outline' }

// ---------------------------------------------------------------- overview tab
function TasksPanel({ deal }: { deal: Deal }) {
  const s = useStore()
  const [title, setTitle] = useState('')
  const [who, setWho] = useState<string>(s.user)
  const [due, setDue] = useState('')
  const tasks = s.tasks.filter((t) => t.deal_id === deal.id)
  const add = (t: string) => { if (t.trim()) { s.addTask({ title: t.trim(), assignee: who || null, deal_id: deal.id, due: due || null }); setTitle(''); setDue(''); s.notify(`Task added${who ? ` for ${who}` : ''}${due ? `, due ${fmtDate(due)}` : ''}`) } }
  return (
    <Card>
      <CardHead title="Tasks" desc={`${tasks.filter((t) => t.status === 'Open').length} open`} />
      <div className="p-5 pt-4">
        <div className="mb-3 flex flex-wrap gap-1.5">{['Broker BOV', 'Rent Comps', 'Sale Comps', 'Request Call', 'Term Sheet'].map((p) => <button key={p} onClick={() => add(p)} className="rounded-full border px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-primary hover:text-primary">+ {p}</button>)}</div>
        <ul className="grid gap-1.5">
          {tasks.map((t) => (
            <li key={t.id} className="flex items-center gap-2.5 rounded-md px-1 py-1.5 text-sm">
              <button onClick={() => s.toggleTask(t.id)} role="checkbox" aria-checked={t.status === 'Done'} aria-label={t.title} className={cn('flex size-[18px] shrink-0 items-center justify-center rounded border transition-colors', t.status === 'Done' ? 'border-primary bg-primary text-primary-foreground' : 'border-input hover:border-primary')}>{t.status === 'Done' && <Check className="size-3" strokeWidth={3} />}</button>
              <span className={cn('min-w-0 flex-1', t.status === 'Done' && 'text-muted-foreground line-through')}>{t.title}{t.due && <span className={cn('ml-2 text-xs', t.status === 'Open' && t.due < new Date().toISOString().slice(0, 10) ? 'font-medium text-red-600 dark:text-red-400' : 'text-muted-foreground')}>due {fmtDate(t.due)}</span>}</span>
              <select value={t.assignee ?? ''} onChange={(e) => s.assignTask(t.id, e.target.value || null)} aria-label={`Assign ${t.title}`} className={cn(inputCls, 'h-7 w-36 text-xs')}><option value="">Unassigned</option>{TEAM_NAMES.map((m) => <option key={m}>{m}</option>)}</select>
            </li>
          ))}
          {tasks.length === 0 && <li className="py-2 text-sm text-muted-foreground">No tasks yet.</li>}
        </ul>
        <form onSubmit={(e) => { e.preventDefault(); add(title) }} className="mt-3 grid grid-cols-[1fr_1fr_auto] gap-2">
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Add a task" aria-label="New task" className={cn(inputCls, 'col-span-3')} />
          <input type="date" value={due} onChange={(e) => setDue(e.target.value)} aria-label="Due date" title="Due date (shows on the calendar)" className={inputCls} />
          <select value={who} onChange={(e) => setWho(e.target.value)} aria-label="Assignee" className={inputCls}><option value="">Unassigned</option>{TEAM_NAMES.map((m) => <option key={m}>{m}</option>)}</select>
          <Btn type="submit" variant="primary" size="icon" aria-label="Add task"><Plus /></Btn>
        </form>
      </div>
    </Card>
  )
}

function CommentsPanel({ deal }: { deal: Deal }) {
  const s = useStore()
  const [body, setBody] = useState('')
  const comments = s.comments.filter((c) => c.deal_id === deal.id)
  return (
    <Card>
      <CardHead title="Comments" desc="Visible to the 1Oak team only" />
      <div className="p-5 pt-4">
        <ul className="grid gap-4">
          {comments.map((c) => <li key={c.id} className="flex gap-3"><Avatar name={c.author} /><div className="min-w-0"><p className="text-sm"><span className="font-medium">{c.author}</span><span className="ml-2 text-xs text-muted-foreground">{timeAgo(c.at)}</span></p><p className="mt-0.5 text-sm leading-relaxed text-foreground/85">{c.body}</p></div></li>)}
          {comments.length === 0 && <li className="text-sm text-muted-foreground">No comments yet.</li>}
        </ul>
        <form onSubmit={(e) => { e.preventDefault(); if (body.trim()) { s.addComment(deal.id, body.trim()); setBody('') } }} className="mt-4 flex gap-2">
          <input value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write a comment" aria-label="New comment" className={inputCls} />
          <Btn type="submit" variant="primary" disabled={!body.trim()}>Post</Btn>
        </form>
      </div>
    </Card>
  )
}

const DEAL_QUICK = [
  { text: 'Soft Quote due', draft: { kind: 'Deliverable' as const, deliverable: 'Soft Quote' } },
  { text: 'Term Sheet due', draft: { kind: 'Deliverable' as const, deliverable: 'Term Sheet' } },
  { text: 'Soft Quote / Term Sheet', draft: { kind: 'Deliverable' as const, deliverable: 'Soft Quote / Term Sheet' } },
  { text: 'Site visit', draft: { kind: 'Site visit' as const, title: 'Site visit', time: '09:00', mins: 120 } },
  { text: 'Follow-up', draft: { kind: 'Follow-up' as const, title: 'Follow up with the borrower', time: '10:00', mins: 30 } },
]

function Relationships({ deal }: { deal: Deal }) {
  const s = useStore()
  const aff = s.affiliates.find((a) => a.id === deal.affiliate_id)
  const client = s.clients.find((c) => c.id === deal.client_id)
  if (!aff && !client) return null
  return (
    <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {client && <span>Client: <button onClick={() => s.openClient(client.id)} className="font-medium text-primary hover:underline">{client.name}</button></span>}
      {aff && <span>Referred by <span className="font-medium text-foreground">{aff.company}</span> ({aff.type})</span>}
    </p>
  )
}

function Overview({ deal }: { deal: Deal }) {
  const s = useStore()
  const history = s.history.filter((h) => h.deal_id === deal.id).slice().reverse()
  return (
    <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
      <div className="grid content-start gap-4">
        <Card className="relative overflow-hidden">
          <div aria-hidden className="pointer-events-none absolute -right-16 -top-16 size-48 rounded-full bg-primary/20 blur-[5rem]" />
          <CardHead title={<span className="flex items-center gap-2"><Sparkles className="size-4 text-primary" />Deal summary</span>} desc="What we know, and why it matters" action={<Badge tone="gold">{fmtPct(ltv(deal), 0)} LTV</Badge>} />
          <div className="relative p-5 pt-4">
            <p className="text-sm leading-relaxed text-foreground/85">{deal.summary || 'No summary yet. Add a comment to brief the team.'}</p>
            <Relationships deal={deal} />
            {deal.highlights.length > 0 && <ul className="mt-4 grid gap-2">{deal.highlights.map((h) => <li key={h} className="flex items-start gap-2.5 text-sm"><Check className="mt-0.5 size-4 shrink-0 text-primary" />{h}</li>)}</ul>}
          </div>
        </Card>
        <FullOverviewForm deal={deal} />
        <SourcesUsesCard rows={deal.sources_uses} loanAmount={deal.loan_amount} value={deal.value || deal.purchase_price || 0} onSave={(rows) => { s.updateSourcesUses(deal.id, rows); s.notify('Sources & uses saved') }} from={(() => { const lead = s.inbox.find((i) => i.deal_id === deal.id && i.submission_id); const sub = lead ? s.submissions.find((x) => x.id === lead.submission_id) : null; return sub ? `package ${sub.ref} from ${s.affiliates.find((a) => a.id === sub.affiliate_id)?.company}` : undefined })()} />
        <CommentsPanel deal={deal} />
      </div>
      <div className="grid content-start gap-4">
        <ScheduleCard refTo={{ deal_id: deal.id }} label="this deal" defaultPeople={['Charlie Thomas', 'Devin Hunter']} quick={DEAL_QUICK} />
        <TasksPanel deal={deal} />
        <Card>
          <CardHead title="Stage history" />
          <ul className="flex flex-col gap-3 p-5 text-sm">
            {history.map((h) => <li key={h.id} className="flex items-center justify-between gap-3"><span>{h.from ? <>{h.from} <ArrowRight className="inline size-3" /> {h.to}</> : `Created in ${h.to}`}<span className="block text-xs text-muted-foreground">{h.by}</span></span><span className="text-xs text-muted-foreground">{timeAgo(h.at)}</span></li>)}
          </ul>
        </Card>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- data room
function DataRoom({ deal }: { deal: Deal }) {
  const s = useStore()
  const [cat, setCat] = useState<string>(DOC_CATEGORIES[0])
  const docs = s.docs.filter((d) => d.deal_id === deal.id)
  const upload = (files: FileList | null) => { if (!files) return; for (const f of Array.from(files)) s.addDoc(deal.id, f.name, cat, f.size > 1e6 ? `${(f.size / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(f.size / 1e3))} KB`); s.notify(`${files.length} file${files.length === 1 ? '' : 's'} added to ${cat}`) }
  return (
    <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
      <Card className="p-2">
        {DOC_CATEGORIES.map((c) => { const n = docs.filter((d) => d.category === c).length; return <button key={c} onClick={() => setCat(c)} className={cn('flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm', cat === c ? 'bg-primary/15 font-medium text-primary' : 'hover:bg-accent')}><Folder className="size-4" /><span className="flex-1 truncate">{c}</span>{n > 0 && <span className="text-xs text-muted-foreground">{n}</span>}</button> })}
      </Card>
      <Card>
        <CardHead title={cat} desc="Demo: files are listed, not stored" action={<label className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-md bg-primary px-3 text-[13px] font-medium text-primary-foreground"><Upload className="size-4" />Upload<input type="file" multiple className="sr-only" onChange={(e) => { upload(e.target.files); e.target.value = '' }} /></label>} />
        <ul className="divide-y p-5 pt-3">
          {docs.filter((d) => d.category === cat).map((d) => <li key={d.id} className="flex items-center gap-3 py-2.5 text-sm"><FileText className="size-4 text-primary" /><span className="min-w-0 flex-1 truncate font-medium">{d.name}</span>{d.from_package && <Badge tone="gold">Affiliate package</Badge>}<span className="text-xs text-muted-foreground">{d.size} · {d.by} · {timeAgo(d.at)}</span><Btn variant="ghost" size="icon" aria-label={`Remove ${d.name}`} onClick={() => s.removeDoc(d.id)}><Trash2 /></Btn></li>)}
          {!docs.some((d) => d.category === cat) && <li><Empty>No files in {cat} yet.</Empty></li>}
        </ul>
      </Card>
    </div>
  )
}

// ---------------------------------------------------------------- escrow checklist (links to the loan file)
function Checklist({ deal }: { deal: Deal }) {
  const s = useStore()
  const loan = loanFor(s, deal.id)
  if (!loan) return (
    <Card className="mx-auto max-w-2xl p-8 text-center">
      <Briefcase className="mx-auto size-8 text-primary" />
      <p className="mt-3 font-medium">No loan file yet</p>
      <p className="mt-1 text-sm text-muted-foreground">A loan file opens on the Clients tab automatically when the deal moves to Escrow. You can open it early.</p>
      <Btn variant="primary" className="mt-4" onClick={() => { const l = s.openLoanFile(deal); s.notify(`Loan file ${l.loan_no} opened`) }}>Open the loan file now</Btn>
    </Card>
  )
  const done = loan.escrow.filter((e) => e.done).length
  const groups = [...new Set(loan.escrow.map((e) => e.group))]
  return (
    <div className="mx-auto grid max-w-4xl gap-4">
      <Card className="flex flex-wrap items-center gap-4 p-5">
        <div className="min-w-0 flex-1"><p className="text-sm text-muted-foreground">Loan file {loan.loan_no}</p><p className="text-lg font-semibold">{done} of {loan.escrow.length} items cleared</p></div>
        <div className="h-2 w-48 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary" style={{ width: `${(done / loan.escrow.length) * 100}%` }} /></div>
        <Btn onClick={() => s.openClient(loan.client_id)}><Briefcase />Open in Clients</Btn>
      </Card>
      {groups.map((g) => (
        <Card key={g}>
          <CardHead title={g} />
          <ul className="grid gap-1 p-3">
            {loan.escrow.filter((e) => e.group === g).map((e) => (
              <li key={e.key}><button onClick={() => s.toggleEscrow(loan.id, e.key)} className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left text-sm hover:bg-accent">
                <span className={cn('flex size-[18px] shrink-0 items-center justify-center rounded border', e.done ? 'border-primary bg-primary text-primary-foreground' : 'border-input')}>{e.done && <Check className="size-3" strokeWidth={3} />}</span>
                <span className={cn('flex-1', e.done && 'text-muted-foreground line-through')}>{e.label}</span><Badge tone="muted">{e.party}</Badge>
              </button></li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------- capital stack and partner sharing
function AllocateModal({ deal, onClose }: { deal: Deal; onClose: () => void }) {
  const s = useStore()
  const [pid, setPid] = useState(s.partners[0]?.id ?? '')
  const p = s.partners.find((x) => x.id === pid)
  const [amount, setAmount] = useState('')
  const [rate, setRate] = useState(String(p?.target_yield ?? 10))
  const [status, setStatus] = useState<ParticipationStatus>('Committed')
  useEffect(() => { if (p) setRate(String(Math.min(p.target_yield, deal.rate - p.servicing_spread))) }, [pid]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Modal title="Add partner capital" onClose={onClose}>
      <div className="grid gap-4">
        <div><label className={labelCls}>Partner</label><select value={pid} onChange={(e) => setPid(e.target.value)} className={inputCls}>{s.partners.map((x) => <option key={x.id} value={x.id}>{x.name} ({x.type})</option>)}</select></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className={labelCls}>Amount</label><input value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={p ? `${fmtUsd(p.min_ticket)} to ${fmtUsd(p.max_ticket)}` : '$'} className={inputCls} /></div>
          <div><label className={labelCls}>Partner coupon %</label><input value={rate} onChange={(e) => setRate(e.target.value)} className={inputCls} /></div>
        </div>
        <div><label className={labelCls}>Status</label><select value={status} onChange={(e) => setStatus(e.target.value as ParticipationStatus)} className={inputCls}>{PARTICIPATION_STATUSES.filter((x) => x !== 'Repaid' && x !== 'Declined').map((x) => <option key={x}>{x}</option>)}</select></div>
        {p && <p className="text-xs text-muted-foreground">Note rate {deal.rate}%. 1Oak keeps the spread to the partner coupon and a {p.processing_fee_pct}% processing fee on funding.</p>}
        <div className="flex justify-end gap-2"><Btn onClick={onClose}>Cancel</Btn><Btn variant="primary" disabled={!num(amount) || !pid} onClick={() => { s.addParticipation({ deal_id: deal.id, partner_id: pid, amount: num(amount), status, partner_rate: Number(rate) || 10, note: '' }); s.notify(`${p?.name} added to the capital stack`); onClose() }}>Add to stack</Btn></div>
      </div>
    </Modal>
  )
}

function CapitalStack({ deal }: { deal: Deal }) {
  const s = useStore()
  const cap = dealCapital(s, deal.id)
  const [adding, setAdding] = useState(false)
  const shared = new Set(deal.shared_with)
  const pctOf = (n: number) => `${Math.min(100, (n / Math.max(1, deal.loan_amount)) * 100)}%`
  const memo = useDealMemo(deal)
  const [preview, setPreview] = useState(false)
  return (
    <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
      <div className="grid content-start gap-4">
        <Card>
          <CardHead title="Capital stack" desc={`${fmtFull(deal.loan_amount)} loan: who funds it`} action={<Btn size="sm" variant="primary" onClick={() => setAdding(true)}><Plus />Add partner capital</Btn>} />
          <div className="p-5">
            <div className="flex h-4 overflow-hidden rounded-full bg-muted">
              <span className="bg-emerald-oak" style={{ width: pctOf(cap.committed) }} title="Partners committed or funded" />
              <span className="bg-primary" style={{ width: pctOf(cap.indicated) }} title="Indicated" />
            </div>
            <div className="mt-3 grid grid-cols-3 gap-3 text-sm">
              <div><p className="text-xs text-muted-foreground"><span className="mr-1.5 inline-block size-2 rounded-full bg-emerald-oak" />Partners committed</p><p className="font-semibold tabular-nums">{fmtUsd(cap.committed)}</p></div>
              <div><p className="text-xs text-muted-foreground"><span className="mr-1.5 inline-block size-2 rounded-full bg-primary" />Indicated</p><p className="font-semibold tabular-nums">{fmtUsd(cap.indicated)}</p></div>
              <div><p className="text-xs text-muted-foreground"><span className="mr-1.5 inline-block size-2 rounded-full bg-muted-foreground/40" />1Oak fund hold</p><p className="font-semibold tabular-nums">{fmtUsd(cap.oakHold)}</p></div>
            </div>
          </div>
          <div className="overflow-x-auto border-t">
            <table className="w-full min-w-[620px] text-sm">
              <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="px-5 py-2.5 font-medium">Partner</th><th className="px-3 py-2.5 text-right font-medium">Amount</th><th className="px-3 py-2.5 text-right font-medium">Share</th><th className="px-3 py-2.5 text-right font-medium">Coupon</th><th className="px-3 py-2.5 font-medium">Status</th><th className="w-10" /></tr></thead>
              <tbody className="divide-y">
                {cap.parts.map((p) => {
                  const partner = s.partners.find((x) => x.id === p.partner_id)
                  return (
                    <tr key={p.id}>
                      <td className="px-5 py-3"><button onClick={() => s.openPartner(p.partner_id)} className="font-medium hover:text-primary">{partner?.name}</button><span className="block text-xs text-muted-foreground">{p.note || partner?.type}</span></td>
                      <td className="px-3 py-3 text-right tabular-nums">{fmtFull(p.amount)}</td>
                      <td className="px-3 py-3 text-right tabular-nums text-muted-foreground">{((p.amount / deal.loan_amount) * 100).toFixed(1)}%</td>
                      <td className="px-3 py-3 text-right tabular-nums">{p.partner_rate}%</td>
                      <td className="px-3 py-3"><select value={p.status} onChange={(e) => s.setParticipation(p.id, { status: e.target.value as ParticipationStatus })} aria-label="Status" className={cn(inputCls, 'h-8 w-32 text-xs')}>{PARTICIPATION_STATUSES.map((x) => <option key={x}>{x}</option>)}</select></td>
                      <td className="pr-3"><Btn variant="ghost" size="icon" aria-label="Remove" onClick={() => s.removeParticipation(p.id)}><X /></Btn></td>
                    </tr>
                  )
                })}
                {cap.parts.length === 0 && <tr><td colSpan={6} className="px-5 py-6 text-center text-muted-foreground">No partner capital yet. 1Oak's fund holds the whole loan.</td></tr>}
              </tbody>
            </table>
          </div>
        </Card>
        <Card>
          <CardHead title="Partner deal memo" desc="The synopsis and ratings partners see with this deal, built from the underwriting" action={<Btn size="sm" onClick={() => setPreview(true)}>Preview as a partner</Btn>} />
          <div className="grid gap-5 p-5 md:grid-cols-[auto_1fr]">
            <div className="flex flex-col items-center gap-1.5 text-center">
              <GradeRing memo={memo} size={76} />
              <p className="text-sm font-semibold">{memo.verdict}</p>
              <p className="text-xs text-muted-foreground">Data confidence {memo.confidence}%</p>
            </div>
            <ul className="grid gap-2.5">
              {memo.factors.map((f) => (
                <li key={f.key} className="grid grid-cols-[130px_1fr_auto_auto] items-center gap-3 text-sm">
                  <span className="truncate">{f.label}</span>
                  <span className="h-1.5 overflow-hidden rounded-full bg-foreground/[0.07]"><span className={cn('block h-full rounded-full', f.score >= 80 ? 'bg-emerald-oak' : f.score >= 65 ? 'bg-[#7fa35b]' : f.score >= 50 ? 'bg-primary' : 'bg-[#d2452c]')} style={{ width: `${Math.max(4, f.score)}%` }} /></span>
                  <span className="w-7 text-right text-xs font-semibold tabular-nums">{f.score}</span>
                  <ConfidenceChip c={f.confidence} />
                </li>
              ))}
            </ul>
          </div>
          <p className="border-t px-5 py-3 text-xs text-muted-foreground">Confidence rises as documents land in the Data Room: appraisals and BOVs verify value, financials verify cash flow, borrower and purchase documents verify the sponsor.</p>
        </Card>
      </div>
      <Card className="self-start">
        <CardHead title={<span className="flex items-center gap-2"><Handshake className="size-4 text-primary" />Partner opportunity streams</span>} desc="Who sees this deal in their portal" />
        <ul className="grid gap-1 p-3">
          {s.partners.map((p) => {
            const on = shared.has(p.id)
            const fits = p.assets.includes(deal.asset_class) || p.markets.includes(deal.state)
            return (
              <li key={p.id}>
                <label className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 hover:bg-accent">
                  <input type="checkbox" checked={on} onChange={() => s.shareDeal(deal.id, on ? deal.shared_with.filter((x) => x !== p.id) : [...deal.shared_with, p.id])} className="size-4 accent-[var(--primary)]" />
                  <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{p.name}</span><span className="block truncate text-xs text-muted-foreground">{fmtUsd(p.min_ticket)} to {fmtUsd(p.max_ticket)} · {p.assets.join(', ')}</span></span>
                  {fits && <Badge tone="green">Fits box</Badge>}
                </label>
              </li>
            )
          })}
        </ul>
        <div className="flex gap-2 border-t p-3">
          <Btn size="sm" onClick={() => s.shareDeal(deal.id, s.partners.filter((p) => p.assets.includes(deal.asset_class) || p.markets.includes(deal.state)).map((p) => p.id))}>Share with every fit</Btn>
          <Btn size="sm" variant="ghost" onClick={() => s.shareDeal(deal.id, [])}>Unshare all</Btn>
        </div>
      </Card>
      {adding && <AllocateModal deal={deal} onClose={() => setAdding(false)} />}
      {preview && <MemoModal deal={deal} preview onClose={() => setPreview(false)} />}
    </div>
  )
}

// ---------------------------------------------------------------- record frame
export function DealRecord() {
  const s = useStore()
  const deal = s.deals.find((d) => d.id === s.open?.id)
  const tab = s.open?.tab ?? 'overview'
  const [reason, setReason] = useState<'Disqualified' | 'Lost' | null>(null)
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('[role="dialog"][aria-modal="true"] [role="dialog"]') && !reason) s.closeDeal() }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  })
  const docCount = useMemo(() => s.docs.filter((d) => d.deal_id === deal?.id).length, [s.docs, deal?.id])
  if (!deal) return null
  const closedOut = deal.stage === 'Disqualified' || deal.stage === 'Lost' || deal.stage === 'NPL Eligibility'
  const cap = dealCapital(s, deal.id)

  return (
    <div className="fixed inset-0 z-[100] flex flex-col bg-background" role="dialog" aria-modal="true" aria-label={deal.property}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b bg-card px-4 py-4 lg:px-6">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2.5"><h2 className="truncate text-xl font-semibold tracking-tight sm:text-2xl">{deal.property}</h2><Badge tone={closedOut ? 'red' : 'gold'}>{deal.stage}</Badge>{dueFor(s, { deal_id: deal.id }) && <DueChip event={dueFor(s, { deal_id: deal.id })!} className="hidden w-auto md:flex" />}</div>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            <Badge tone="muted">{deal.asset_class}</Badge><Badge tone="muted">{deal.loan_type}</Badge><span className="font-medium text-foreground">{fmtUsd(deal.loan_amount)}</span>
            <span>{deal.borrower} · {deal.city}, {deal.state}</span>
            {cap.committed > 0 && <Badge tone="green">{fmtUsd(cap.committed)} partner capital</Badge>}
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {!closedOut ? (
            <>
              <div className="hidden items-center gap-1 xl:flex" role="group" aria-label="Stage">
                {ACTIVE_STAGES.map((st) => <button key={st} disabled={st === deal.stage} onClick={() => s.changeStage(deal.id, st as Stage)} className={cn('rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors', st === deal.stage ? 'cursor-default border-primary bg-primary text-primary-foreground' : 'text-muted-foreground hover:border-primary/60 hover:text-foreground')}>{st}</button>)}
              </div>
              <select value={deal.stage} onChange={(e) => s.changeStage(deal.id, e.target.value as Stage)} aria-label="Stage" className={cn(inputCls, 'h-8 w-auto text-xs xl:hidden')}>{ACTIVE_STAGES.map((st) => <option key={st}>{st}</option>)}</select>
              <Btn size="sm" className="border-amber-400/30 text-amber-700 hover:bg-amber-400/10 dark:text-amber-300" onClick={() => setReason('Disqualified')}>Disqualify</Btn>
              <Btn size="sm" variant="danger" onClick={() => setReason('Lost')}>Mark lost</Btn>
            </>
          ) : <Btn size="sm" variant="primary" onClick={() => s.reactivate(deal.id)}>Reactivate to {deal.prior_stage ?? 'Intake'}</Btn>}
          <Btn variant="ghost" size="icon" onClick={s.closeDeal} aria-label="Close deal"><X /></Btn>
        </div>
      </div>
      {closedOut && deal.lost_reason && <div className="border-b bg-red-400/10 px-4 py-2 text-sm text-red-700 dark:text-red-200 lg:px-6"><span className="font-semibold">Reason: </span>{deal.lost_reason}</div>}
      <div className="overflow-x-auto border-b bg-card px-4 lg:px-6">
        <div role="tablist" aria-label="Deal sections" className="flex min-w-max gap-1">
          {DEAL_TABS.map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} onClick={() => s.setDealTab(t)} className={cn('flex items-center gap-2 border-b-2 px-3 py-3 text-sm font-medium transition-colors', tab === t ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground')}>
              {DEAL_TAB_LABELS[t]}
              {t === 'dataroom' && <span className="rounded-full bg-muted px-1.5 text-[10px] tabular-nums text-muted-foreground">{docCount}</span>}
              {t === 'capital' && deal.shared_with.length > 0 && <span className="rounded-full bg-primary/15 px-1.5 text-[10px] tabular-nums text-primary">{deal.shared_with.length}</span>}
            </button>
          ))}
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-4 py-5 lg:px-6" key={deal.id + tab}>
        {tab === 'overview' ? <Overview deal={deal} /> : tab === 'dataroom' ? <DataRoom deal={deal} /> : tab === 'underwriting' ? <UnderwritingPane deal={deal} /> : tab === 'softquote' ? <SoftQuotePane deal={deal} /> : tab === 'termsheet' ? <TermSheetPane deal={deal} /> : tab === 'memo' ? <InternalMemo deal={deal} /> : tab === 'checklist' ? <Checklist deal={deal} /> : <CapitalStack deal={deal} />}
      </div>
      {reason && <ReasonDialog deal={deal} kind={reason} onClose={() => setReason(null)} />}
    </div>
  )
}
