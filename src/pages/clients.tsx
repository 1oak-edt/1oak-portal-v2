// Clients: borrowers and deal submitters. A deal that reaches Escrow opens a loan file here; at Financed the file
// becomes a serviced loan. Loan administration: secured banking, payments, draws, maturity and extensions.
import { useMemo, useState } from 'react'
import { ArrowLeft, Banknote, Briefcase, CalendarClock, Check, CircleDollarSign, Eye, Hammer, Landmark, Lock, Plus, ShieldAlert, ShieldCheck } from 'lucide-react'
import { DRAW_STATUSES, daysUntil, fmtDate, fmtFull, fmtShort, fmtUsd, isoDay, mask, type DrawStatus, type Loan } from '../data/model'
import { dealCapital, drawnHoldback, loanBalance, useStore } from '../store'
import { Avatar, Badge, Btn, Card, CardHead, Empty, Modal, PageHead, StatCard, inputCls, labelCls } from '../ui'
import { Facts, NewDealModal, num } from '../shell'
import { cn } from '@/lib/utils'
import { ScheduleCard } from './calendar'

const LOAN_TONE = { Escrow: 'gold', Funded: 'green', Extended: 'default', 'Paid off': 'muted' } as const
const DRAW_TONE: Record<DrawStatus, 'outline' | 'gold' | 'default' | 'green' | 'muted'> = { Scheduled: 'outline', Requested: 'gold', Inspection: 'gold', Approved: 'default', Funded: 'green' }

export const nextPayment = (l: Loan) => l.payments.find((p) => p.status !== 'Paid') ?? null

// The loan's life on one line: close, draws, payments, maturity
function Timeline({ loan }: { loan: Loan }) {
  const start = new Date(loan.close_date).getTime()
  const end = new Date(loan.maturity).getTime()
  const pos = (iso: string) => `${Math.min(100, Math.max(0, ((new Date(iso).getTime() - start) / (end - start)) * 100))}%`
  const todayPos = pos(isoDay(0))
  return (
    <div className="px-1 pb-2 pt-6">
      <div className="relative h-2 rounded-full bg-muted">
        <div className="absolute inset-y-0 left-0 rounded-full bg-primary/40" style={{ width: todayPos }} />
        {loan.draws.map((d) => <span key={d.id} title={`Draw ${d.n}: ${d.line} (${d.status})`} className={cn('absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rotate-45 border-2 border-card', d.status === 'Funded' ? 'bg-emerald-oak' : 'bg-primary')} style={{ left: pos(d.target) }} />)}
        <span className="absolute -top-6 -translate-x-1/2 whitespace-nowrap rounded bg-foreground px-1.5 py-0.5 text-[10px] font-semibold text-background" style={{ left: todayPos }}>Today</span>
        <span className="absolute top-1/2 h-4 w-0.5 -translate-y-1/2 bg-foreground" style={{ left: todayPos }} />
      </div>
      <div className="mt-2 flex justify-between text-xs text-muted-foreground"><span>{loan.status === 'Escrow' ? 'Target close' : 'Closed'} {fmtDate(loan.close_date)}</span><span>Maturity {fmtDate(loan.maturity)}{loan.extension.options - loan.extension.used > 0 && ` · ${loan.extension.options - loan.extension.used} × ${loan.extension.months}-mo extension left`}</span></div>
    </div>
  )
}

function AddDrawModal({ loan, onClose }: { loan: Loan; onClose: () => void }) {
  const s = useStore()
  const [line, setLine] = useState('')
  const [amount, setAmount] = useState('')
  const [target, setTarget] = useState(isoDay(30))
  return (
    <Modal title="Add a draw to the schedule" onClose={onClose}>
      <div className="grid gap-5">
        <div><label className={labelCls}>Budget line</label><input value={line} onChange={(e) => setLine(e.target.value)} className={inputCls} placeholder="e.g. Roof replacement" /></div>
        <div className="grid grid-cols-2 gap-3"><div><label className={labelCls}>Amount</label><input value={amount} onChange={(e) => setAmount(e.target.value)} className={inputCls} placeholder="$" /></div><div><label className={labelCls}>Target date</label><input type="date" value={target} onChange={(e) => setTarget(e.target.value)} className={inputCls} /></div></div>
        <p className="text-xs text-muted-foreground">Holdback remaining: {fmtFull(loan.holdback - loan.draws.reduce((a, d) => a + d.amount, 0))} unscheduled.</p>
        <div className="flex justify-end gap-2"><Btn onClick={onClose}>Cancel</Btn><Btn variant="primary" disabled={!line || !num(amount)} onClick={() => { s.addDraw(loan.id, { line, amount: num(amount), target }); onClose() }}>Add draw</Btn></div>
      </div>
    </Modal>
  )
}

export function LoanAdmin({ loan }: { loan: Loan }) {
  const s = useStore()
  const deal = s.deals.find((d) => d.id === loan.deal_id)
  const [addingDraw, setAddingDraw] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const cap = dealCapital(s, loan.deal_id)
  const bal = loanBalance(loan)
  const next = nextPayment(loan)
  const escrowDone = loan.escrow.filter((e) => e.done).length
  const ready = escrowDone === loan.escrow.length
  const drawn = drawnHoldback(loan)
  const takeouts = s.affiliates.filter((a) => a.type !== 'CRE Broker')
  const pays = showAll ? loan.payments : loan.payments.filter((p) => p.status !== 'Paid').slice(0, 4).concat(loan.payments.filter((p) => p.status === 'Paid').slice(-2)).sort((a, b) => a.due.localeCompare(b.due))
  const dist = cap.parts.filter((p) => p.status === 'Funded' || p.status === 'Committed')
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 border-b bg-gradient-to-r from-primary/10 to-transparent px-6 py-4">
        <span className="flex size-10 items-center justify-center rounded-lg bg-primary/15 text-primary"><Briefcase className="size-5" /></span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 font-semibold">{loan.loan_no}<Badge tone={LOAN_TONE[loan.status]}>{loan.status}</Badge>{loan.status === 'Escrow' && <Badge tone="outline">Closes {fmtShort(loan.close_date)} ({daysUntil(loan.close_date)}d)</Badge>}</p>
          <button onClick={() => deal && s.openDeal(deal.id)} className="text-sm text-muted-foreground hover:text-primary">{deal?.property}, {deal?.city}, {deal?.state} · {deal?.loan_type}</button>
        </div>
        {loan.status === 'Escrow' && <Btn variant="primary" disabled={!ready} title={ready ? '' : 'Clear every escrow item first'} onClick={() => deal && s.changeStage(deal.id, 'Financed')}><CircleDollarSign />Fund loan</Btn>}
        {(loan.status === 'Funded' || loan.status === 'Extended') && <Btn disabled={loan.extension.used >= loan.extension.options} onClick={() => { s.extendLoan(loan.id); s.notify(`Extended ${loan.extension.months} months; ${loan.extension.fee_pct}% fee due`) }}>Exercise extension</Btn>}
      </div>
      <div className="grid gap-px bg-border sm:grid-cols-2 xl:grid-cols-4">
        {[['Principal', fmtFull(loan.principal), `Balance ${fmtFull(bal)}`], ['Rate', `${loan.rate}% IO`, `${loan.points} pts · default ${loan.default_rate}%`], ['Next payment', next ? fmtFull(next.interest + next.principal) : 'None', next ? `${next.status} ${fmtDate(next.due)}` : loan.status === 'Escrow' ? `First due ${fmtDate(loan.first_payment)}` : 'Paid in full'], ['Maturity', fmtDate(loan.maturity), loan.status === 'Paid off' ? 'Paid off' : `${daysUntil(loan.maturity)} days left`]].map(([k, v, sub]) => (
          <div key={k} className="bg-card px-6 py-3.5"><p className="text-xs text-muted-foreground">{k}</p><p className="mt-0.5 text-lg font-semibold tabular-nums">{v}</p><p className={cn('text-xs', String(sub).startsWith('Late') ? 'font-medium text-red-600 dark:text-red-300' : 'text-muted-foreground')}>{sub}</p></div>
        ))}
      </div>
      <div className="px-6"><Timeline loan={loan} /></div>

      <div className="grid gap-5 p-6 xl:grid-cols-2">
        {loan.status === 'Escrow' ? (
          <div className="rounded-lg border p-4">
            <p className="mb-2 flex items-center justify-between text-sm font-semibold">Escrow checklist<span className="text-xs font-normal text-muted-foreground">{escrowDone} of {loan.escrow.length}</span></p>
            <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary" style={{ width: `${(escrowDone / loan.escrow.length) * 100}%` }} /></div>
            <ul className="grid gap-0.5">{loan.escrow.map((e) => <li key={e.key}><button onClick={() => s.toggleEscrow(loan.id, e.key)} className="flex w-full items-center gap-2.5 rounded px-1.5 py-1.5 text-left text-sm hover:bg-accent"><span className={cn('flex size-4 shrink-0 items-center justify-center rounded border', e.done ? 'border-primary bg-primary text-primary-foreground' : 'border-input')}>{e.done && <Check className="size-3" strokeWidth={3} />}</span><span className={cn('flex-1', e.done && 'text-muted-foreground line-through')}>{e.label}</span><span className="text-[11px] text-muted-foreground">{e.party}</span></button></li>)}</ul>
          </div>
        ) : (
          <div className="rounded-lg border p-4">
            <p className="mb-2 flex items-center justify-between text-sm font-semibold"><span className="flex items-center gap-2"><CalendarClock className="size-4 text-primary" />Payment schedule</span><button onClick={() => setShowAll(!showAll)} className="text-xs font-normal text-primary hover:underline">{showAll ? 'Show fewer' : `All ${loan.payments.length}`}</button></p>
            <ul className="max-h-72 divide-y overflow-y-auto">
              {pays.map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-2 text-sm">
                  <span className="w-24 text-xs text-muted-foreground">{fmtDate(p.due)}</span>
                  <span className="flex-1 tabular-nums">{fmtFull(p.interest + p.principal)}{p.principal > 0 && <span className="ml-1 text-xs text-muted-foreground">incl. principal</span>}</span>
                  <Badge tone={p.status === 'Paid' ? 'green' : p.status === 'Late' ? 'red' : p.status === 'Due' ? 'gold' : 'outline'}>{p.status}{p.paid_on ? ` ${fmtShort(p.paid_on)}` : ''}</Badge>
                  {(p.status === 'Due' || p.status === 'Late') && <Btn size="sm" onClick={() => { s.recordPayment(loan.id, p.id); s.notify('Payment recorded; partner distributions scheduled for the 10th') }}>Record</Btn>}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="rounded-lg border p-4">
          <p className="mb-2 flex items-center justify-between text-sm font-semibold"><span className="flex items-center gap-2"><Hammer className="size-4 text-primary" />Draw schedule</span><Btn size="sm" variant="ghost" onClick={() => setAddingDraw(true)}><Plus />Add draw</Btn></p>
          {loan.holdback > 0 && <div className="mb-3"><div className="flex justify-between text-xs text-muted-foreground"><span>Holdback {fmtFull(loan.holdback)}</span><span>{fmtFull(drawn)} funded · {fmtFull(loan.holdback - drawn)} remaining</span></div><div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full bg-emerald-oak" style={{ width: `${(drawn / loan.holdback) * 100}%` }} /></div></div>}
          {loan.draws.length ? (
            <ul className="divide-y">
              {loan.draws.map((d) => {
                const i = DRAW_STATUSES.indexOf(d.status)
                const nextSt = DRAW_STATUSES[i + 1]
                return (
                  <li key={d.id} className="flex items-center gap-3 py-2 text-sm">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-semibold">{d.n}</span>
                    <span className="min-w-0 flex-1"><span className="block truncate">{d.line}</span><span className="text-xs text-muted-foreground">{d.funded_on ? `Funded ${fmtDate(d.funded_on)}` : `Target ${fmtDate(d.target)}`}</span></span>
                    <span className="tabular-nums">{fmtUsd(d.amount)}</span>
                    <Badge tone={DRAW_TONE[d.status]}>{d.status}</Badge>
                    {nextSt && loan.status !== 'Escrow' && <Btn size="sm" variant="ghost" onClick={() => { s.setDrawStatus(loan.id, d.id, nextSt); s.notify(`Draw ${d.n}: ${nextSt}`) }}>{nextSt === 'Requested' ? 'Request' : nextSt === 'Inspection' ? 'Inspect' : nextSt === 'Approved' ? 'Approve' : 'Fund'}</Btn>}
                  </li>
                )
              })}
            </ul>
          ) : <p className="py-4 text-center text-sm text-muted-foreground">No construction or renovation holdback on this loan.</p>}
        </div>

        <div className="rounded-lg border p-4">
          <p className="mb-3 flex items-center justify-between text-sm font-semibold"><span className="flex items-center gap-2"><Lock className="size-4 text-primary" />Secured banking</span><span className="text-[11px] font-normal text-muted-foreground">Account numbers masked; full numbers stay in the vault</span></p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-md bg-muted/50 p-3 text-sm"><p className="mb-1 flex items-center justify-between text-xs text-muted-foreground">Borrower payment account{loan.borrower_bank.verified ? <Badge tone="green"><ShieldCheck />Verified</Badge> : <Badge tone="red"><ShieldAlert />Unverified</Badge>}</p><p className="font-medium">{loan.borrower_bank.bank || 'Not on file'}</p><p className="font-mono text-xs text-muted-foreground">{loan.borrower_bank.account ? `Acct ${mask(loan.borrower_bank.account)} · Rtg ${loan.borrower_bank.routing}` : 'Collect at closing'}</p><label className="mt-2 flex items-center gap-2 text-xs"><input type="checkbox" checked={loan.borrower_bank.autopay} onChange={() => s.updateLoan(loan.id, { borrower_bank: { ...loan.borrower_bank, autopay: !loan.borrower_bank.autopay } })} className="accent-[var(--primary)]" />ACH autopay on the 1st</label></div>
            <div className="rounded-md bg-muted/50 p-3 text-sm"><p className="mb-1 flex items-center justify-between text-xs text-muted-foreground">Title / escrow agent{loan.title.wire_verified ? <Badge tone="green"><ShieldCheck />Wire verified</Badge> : <Badge tone="red"><ShieldAlert />Wire unverified</Badge>}</p><p className="font-medium">{loan.title.company || 'Not assigned'}</p><p className="text-xs text-muted-foreground">{loan.title.officer} · File {loan.title.file_no}</p>{!loan.title.wire_verified && loan.title.company && <Btn size="sm" className="mt-2" onClick={() => { s.updateLoan(loan.id, { title: { ...loan.title, wire_verified: true } }); s.notify('Wire instructions marked verified by call-back') }}>Mark verified by call-back</Btn>}</div>
          </div>
          <div className="mt-3"><Facts cols={4} rows={[['Interest reserve', fmtUsd(loan.interest_reserve)], ['Extension', `${loan.extension.options} × ${loan.extension.months} mo`], ['Extension fee', `${loan.extension.fee_pct}%`], ['Used', String(loan.extension.used)]]} /></div>
        </div>

        <div className="rounded-lg border p-4">
          <p className="mb-2 flex items-center gap-2 text-sm font-semibold"><Banknote className="size-4 text-primary" />Capital behind this loan</p>
          <ul className="divide-y text-sm">
            {dist.map((p) => { const partner = s.partners.find((x) => x.id === p.partner_id); return <li key={p.id} className="flex items-center gap-3 py-2"><button onClick={() => s.openPartner(p.partner_id)} className="min-w-0 flex-1 truncate text-left font-medium hover:text-primary">{partner?.name}</button><span className="tabular-nums">{fmtUsd(p.amount)}</span><span className="w-28 text-right text-xs text-muted-foreground">{fmtFull(Math.round((p.amount * p.partner_rate) / 1200))}/mo at {p.partner_rate}%</span></li> })}
            <li className="flex items-center gap-3 py-2"><span className="flex-1 font-medium">1Oak preferred fund</span><span className="tabular-nums">{fmtUsd(cap.oakHold)}</span><span className="w-28 text-right text-xs text-muted-foreground">{((cap.oakHold / loan.principal) * 100).toFixed(0)}% of loan</span></li>
          </ul>
          {(loan.status === 'Funded' || loan.status === 'Extended') && <p className="mt-3 text-xs text-muted-foreground"><Landmark className="mr-1 inline size-3.5" />Takeout and loan-sale options: {takeouts.map((a) => a.company).join(', ')}.</p>}
        </div>
      </div>
      {addingDraw && <AddDrawModal loan={loan} onClose={() => setAddingDraw(false)} />}
    </Card>
  )
}

function ClientProfile({ id }: { id: string }) {
  const s = useStore()
  const c = s.clients.find((x) => x.id === id)
  const [newDeal, setNewDeal] = useState(false)
  if (!c) return null
  const loans = s.loans.filter((l) => l.client_id === c.id).sort((a, b) => ['Escrow', 'Funded', 'Extended', 'Paid off'].indexOf(a.status) - ['Escrow', 'Funded', 'Extended', 'Paid off'].indexOf(b.status))
  const deals = s.deals.filter((d) => d.client_id === c.id && !s.loans.some((l) => l.deal_id === d.id))
  const outstanding = loans.reduce((a, l) => a + loanBalance(l), 0)
  return (
    <div>
      <button onClick={s.closeClient} className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" />All clients</button>
      <div className="mb-5 flex flex-wrap items-start gap-5">
        <Avatar name={c.name} className="size-12 text-sm" />
        <div className="min-w-0 flex-1"><h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">{c.name}<Badge tone="muted">{c.kind}</Badge></h1><p className="mt-1 text-sm text-muted-foreground">{c.contact} · {c.email} · {c.phone} · {c.city}, {c.state} · owner {c.owner} · client since {fmtDate(c.since)}</p></div>
        <Btn onClick={() => setNewDeal(true)}><Plus />New deal for this client</Btn>
        <Btn variant="primary" onClick={() => s.startPreview({ kind: 'client', id: c.id })}><Eye />View their portal</Btn>
      </div>
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Outstanding with 1Oak" value={fmtUsd(outstanding)} foot={`${loans.filter((l) => l.status === 'Funded' || l.status === 'Extended').length} serviced loans`} sub={`${loans.filter((l) => l.status === 'Paid off').length} paid off`} />
        <StatCard label="In escrow" value={String(loans.filter((l) => l.status === 'Escrow').length)} foot={fmtUsd(loans.filter((l) => l.status === 'Escrow').reduce((a, l) => a + l.principal, 0))} sub="Closing" />
        <StatCard label="Submitted deals" value={String(deals.length)} foot={fmtUsd(deals.reduce((a, d) => a + d.loan_amount, 0))} sub="In the pipeline, before escrow" />
        <StatCard label="Monthly interest" value={fmtFull(loans.filter((l) => l.status === 'Funded' || l.status === 'Extended').reduce((a, l) => a + (l.principal * l.rate) / 1200, 0))} foot="Due on the 1st" sub="Interest only" />
      </div>
      {deals.length > 0 && (
        <Card className="mt-4"><CardHead title="Deals submitted" desc="Not yet in escrow" />
          <ul className="divide-y p-2 pt-3">{deals.map((d) => <li key={d.id}><button onClick={() => s.openDeal(d.id)} className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm hover:bg-accent"><span className="min-w-0 flex-1"><span className="block font-medium">{d.property}</span><span className="text-xs text-muted-foreground">{d.loan_type} · {d.asset_class}</span></span><span className="tabular-nums">{fmtUsd(d.loan_amount)}</span><Badge tone="outline">{d.stage}</Badge></button></li>)}</ul>
        </Card>
      )}
      <div className="mt-4"><ScheduleCard refTo={{ client_id: c.id }} label={c.name} defaultPeople={[c.owner]} quick={[{ text: 'Follow-up call', draft: { kind: 'Follow-up', title: `Follow up: ${c.name}`, time: '10:00', mins: 30 } }, { text: 'Site visit', draft: { kind: 'Site visit', title: `Site visit: ${c.name}`, time: '09:00', mins: 120 } }, { text: 'Deadline', draft: { kind: 'Deadline', title: `${c.name}: ` } }]} /></div>
      <h2 className="mb-3 mt-6 text-base font-semibold">Loan administration</h2>
      <div className="grid gap-5">{loans.map((l) => <LoanAdmin key={l.id} loan={l} />)}{loans.length === 0 && <Empty>No loan files yet. One opens here when a deal for this client moves to Escrow.</Empty>}</div>
      {newDeal && <NewDealModal seed={{ borrower: c.name, contact_name: c.contact, contact_email: c.email, contact_phone: c.phone, city: c.city, state: c.state, client_id: c.id, source: 'Repeat client', property: '' }} onClose={() => setNewDeal(false)} />}
    </div>
  )
}

export function ClientsPage() {
  const s = useStore()
  const [tab, setTab] = useState<'escrow' | 'servicing' | 'all'>('escrow')
  const rows = useMemo(() => s.clients.map((c) => {
    const loans = s.loans.filter((l) => l.client_id === c.id)
    const deals = s.deals.filter((d) => d.client_id === c.id)
    return { c, loans, deals, outstanding: loans.reduce((a, l) => a + loanBalance(l), 0) }
  }), [s.clients, s.loans, s.deals])
  if (s.clientId) return <ClientProfile id={s.clientId} />
  const escrow = s.loans.filter((l) => l.status === 'Escrow').sort((a, b) => a.close_date.localeCompare(b.close_date))
  const servicing = s.loans.filter((l) => l.status === 'Funded' || l.status === 'Extended')
  const late = servicing.filter((l) => l.payments.some((p) => p.status === 'Late'))
  const openDraws = servicing.flatMap((l) => l.draws.filter((d) => d.status === 'Requested' || d.status === 'Inspection' || d.status === 'Approved').map((d) => ({ l, d })))
  const maturing = servicing.filter((l) => daysUntil(l.maturity) <= 120)
  const clientName = (id: string) => s.clients.find((c) => c.id === id)?.name ?? ''
  const propertyOf = (l: Loan) => s.deals.find((d) => d.id === l.deal_id)?.property ?? ''
  return (
    <div>
      <PageHead title="Clients" desc="Borrowers and deal submitters. Escrow opens the loan file; funding starts servicing: payments, draws, maturities and secured banking." />
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Loans in escrow" value={String(escrow.length)} foot={fmtUsd(escrow.reduce((a, l) => a + l.principal, 0))} sub={escrow[0] ? `Next close ${fmtDate(escrow[0].close_date)}` : 'None'} />
        <StatCard label="Serviced portfolio" value={fmtUsd(servicing.reduce((a, l) => a + loanBalance(l), 0))} foot={`${servicing.length} loans`} sub={`${fmtFull(servicing.reduce((a, l) => a + (l.principal * l.rate) / 1200, 0))} monthly interest`} />
        <StatCard label="Draws in process" value={String(openDraws.length)} up={false} foot={fmtUsd(openDraws.reduce((a, x) => a + x.d.amount, 0))} sub="Requested, inspection or approved" />
        <StatCard label="Maturing in 120 days" value={String(maturing.length)} up={!late.length} foot={late.length ? `${late.length} loan${late.length === 1 ? '' : 's'} with a late payment` : 'No late payments'} sub="Plan extensions or payoffs" />
      </div>
      {(openDraws.length > 0 || late.length > 0) && (
        <Card className="mt-4 border-primary/40"><CardHead title="Needs attention" />
          <ul className="divide-y p-2 pt-3 text-sm">
            {late.map((l) => <li key={l.id}><button onClick={() => s.openClient(l.client_id)} className="flex w-full items-center gap-3 rounded px-3 py-2 text-left hover:bg-accent"><Badge tone="red">Late payment</Badge><span className="flex-1">{l.loan_no} · {clientName(l.client_id)}</span></button></li>)}
            {openDraws.map(({ l, d }) => <li key={d.id}><button onClick={() => s.openClient(l.client_id)} className="flex w-full items-center gap-3 rounded px-3 py-2 text-left hover:bg-accent"><Badge tone="gold">Draw {d.status.toLowerCase()}</Badge><span className="flex-1">{l.loan_no} · {d.line} · {fmtUsd(d.amount)}</span><span className="text-xs text-muted-foreground">{clientName(l.client_id)}</span></button></li>)}
          </ul>
        </Card>
      )}
      <div role="tablist" className="mb-4 mt-5 flex gap-1 border-b">
        {([['escrow', `Escrow (${escrow.length})`], ['servicing', `Servicing (${servicing.length})`], ['all', `All clients (${s.clients.length})`]] as const).map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cn('-mb-px border-b-2 px-3 py-2.5 text-sm', tab === k ? 'border-primary font-medium text-primary' : 'border-transparent text-muted-foreground hover:text-foreground')}>{l}</button>)}
      </div>
      {tab !== 'all' ? (
        <div className="grid gap-3">
          {(tab === 'escrow' ? escrow : servicing).map((l) => {
            const done = l.escrow.filter((e) => e.done).length
            const np = nextPayment(l)
            return (
              <Card key={l.id} className="cursor-pointer p-4 transition-colors hover:border-primary/40" >
                <button onClick={() => s.openClient(l.client_id)} className="flex w-full flex-wrap items-center gap-5 text-left">
                  <span className="min-w-0 flex-1"><span className="flex items-center gap-2 font-medium">{clientName(l.client_id)}<Badge tone={LOAN_TONE[l.status]}>{l.status}</Badge></span><span className="block text-sm text-muted-foreground">{l.loan_no} · {propertyOf(l)}</span></span>
                  <span className="text-right"><span className="block font-semibold tabular-nums">{fmtUsd(l.principal)}</span><span className="text-xs text-muted-foreground">{l.rate}% · {l.term_months} mo</span></span>
                  {tab === 'escrow' ? (
                    <span className="w-56"><span className="flex justify-between text-xs text-muted-foreground"><span>{done}/{l.escrow.length} cleared</span><span>closes {fmtShort(l.close_date)}</span></span><span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-muted"><span className="block h-full bg-primary" style={{ width: `${(done / l.escrow.length) * 100}%` }} /></span>{!l.title.wire_verified && <span className="mt-1 block text-[11px] text-red-600 dark:text-red-300">Wire not verified</span>}</span>
                  ) : (
                    <span className="w-56 text-right text-xs"><span className="block">{np ? <>Next {fmtFull(np.interest)} · <span className={np.status === 'Late' ? 'font-medium text-red-600 dark:text-red-300' : ''}>{np.status} {fmtShort(np.due)}</span></> : 'Paid'}</span><span className="text-muted-foreground">Matures {fmtDate(l.maturity)}</span></span>
                  )}
                </button>
              </Card>
            )
          })}
          {(tab === 'escrow' ? escrow : servicing).length === 0 && <Empty>Nothing here. Drag a deal to Escrow on the Overview to open a loan file.</Empty>}
        </div>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="px-6 py-2.5 font-medium">Client</th><th className="px-3 py-2.5 font-medium">Contact</th><th className="px-3 py-2.5 text-right font-medium">Deals</th><th className="px-3 py-2.5 text-right font-medium">Loans</th><th className="px-3 py-2.5 text-right font-medium">Outstanding</th><th className="px-3 py-2.5 font-medium">Owner</th></tr></thead>
            <tbody className="divide-y">{rows.map(({ c, loans, deals, outstanding }) => <tr key={c.id} onClick={() => s.openClient(c.id)} className="cursor-pointer hover:bg-accent/50"><td className="px-6 py-3"><span className="font-medium">{c.name}</span><span className="block text-xs text-muted-foreground">{c.kind} · {c.city}, {c.state}</span></td><td className="px-3 py-3 text-xs">{c.contact}<span className="block text-muted-foreground">{c.email}</span></td><td className="px-3 py-3 text-right tabular-nums">{deals.length}</td><td className="px-3 py-3 text-right tabular-nums">{loans.length}</td><td className="px-3 py-3 text-right font-medium tabular-nums">{outstanding ? fmtUsd(outstanding) : 'n/a'}</td><td className="px-3 py-3"><Avatar name={c.owner} /></td></tr>)}</tbody>
          </table>
        </Card>
      )}
    </div>
  )
}
