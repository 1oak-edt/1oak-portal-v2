// The outside views. Partners get an opportunity stream (the deals the team shares from the Overview) and a mirror
// of their accounting; clients get their loans, payments, draws and documents. Both read the same records the team
// works, filtered to their own slice.
import { useMemo, useRef, useState, type ReactNode } from 'react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { BarChart3, Briefcase, CalendarClock, Check, FileText, Hammer, Handshake, LayoutDashboard, LogOut, MapPin, PanelLeft, Send, ShieldCheck, Upload, Wallet } from 'lucide-react'
import { ASSET_CLASSES, LOAN_TYPES, addMonths, daysUntil, fmtDate, fmtFull, fmtShort, fmtUsd, ltv, mask, type Deal, type Loan } from '../data/model'
import { dealCapital, loanBalance, drawnHoldback, partnerTotals, useStore, type PortalView } from '../store'
import { Avatar, Badge, Btn, Card, CardHead, Empty, Modal, PageHead, StatCard, inputCls, labelCls } from '../ui'
import { BrandBlock, PreviewBanner, Toast, num } from '../shell'
import { nextPayment } from '../pages/clients'
import { ThemeToggle, useChartColors } from '@/lib/theme'
import { cn } from '@/lib/utils'
import { AffiliatePortal } from './affiliate'
import { CityClock, useReveal } from '../fx'
import { MemoModal, MemoSnapshot, partnerCoupon, useDealMemo } from './memo'

export type NavItem = { key: PortalView; label: string; icon: typeof Wallet; badge?: number }

export function PortalFrame({ title, sub, person, nav, onSignOut, children, contactNote }: { title: string; sub: string; person: string; nav: NavItem[]; onSignOut: () => void; children: ReactNode; contactNote?: string }) {
  const s = useStore()
  const [mobile, setMobile] = useState(false)
  const mainRef = useRef<HTMLElement>(null)
  useReveal(mainRef, s.portalView)
  return (
    <div className="flex min-h-dvh bg-background">
      <aside className={cn('fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r bg-card transition-transform lg:sticky lg:top-0 lg:h-dvh lg:translate-x-0', s.preview && 'lg:top-8 lg:h-[calc(100dvh-2rem)]', mobile ? 'translate-x-0' : '-translate-x-full')}>
        <div className="flex h-16 shrink-0 items-center border-b px-4"><BrandBlock caption={sub} /></div>
        <nav className="flex-1 p-3">
          <ul className="grid gap-0.5">
            {nav.map(({ key, label, icon: Icon, badge }) => (
              <li key={key}><button onClick={() => { s.setPortalView(key); setMobile(false) }} aria-current={s.portalView === key ? 'page' : undefined} className={cn('flex h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-sm transition-colors', s.portalView === key ? 'bg-primary/15 font-medium text-primary' : 'text-foreground/75 hover:bg-accent hover:text-foreground')}><Icon className="size-4" />{label}{!!badge && <span className="ml-auto rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-primary-foreground">{badge}</span>}</button></li>
            ))}
          </ul>
          <div className="mt-6 rounded-lg border bg-gradient-to-b from-primary/10 to-transparent p-3"><p className="text-sm font-medium">Your 1Oak contact</p><p className="mt-1 text-xs text-muted-foreground">{contactNote ?? 'Questions about a loan or a statement? Reply to any 1Oak email, or call (602) 555-0100.'}</p></div>
        </nav>
        <div className="flex items-center gap-2.5 border-t p-3"><Avatar name={person} className="size-8 text-xs" /><div className="min-w-0 flex-1 leading-tight"><p className="truncate text-sm font-medium">{person}</p><p className="truncate text-xs text-muted-foreground">{title}</p></div><Btn variant="ghost" size="icon" onClick={onSignOut} aria-label="Sign out"><LogOut /></Btn></div>
      </aside>
      {mobile && <div className="fixed inset-0 z-40 bg-black/60 lg:hidden" onClick={() => setMobile(false)} />}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className={cn('sticky z-30 flex h-16 items-center gap-3 border-b bg-background/80 px-4 backdrop-blur-xl lg:px-8', s.preview ? 'top-8' : 'top-0')}>
          <Btn variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobile(true)} aria-label="Menu"><PanelLeft /></Btn>
          <p className="text-sm"><span className="text-muted-foreground">{title} / </span><span className="font-medium">{nav.find((n) => n.key === s.portalView)?.label}</span></p>
          <div className="ml-auto flex items-center gap-2.5"><CityClock className="mr-2 hidden lg:flex" /><Badge tone="gold" className="hidden md:inline-flex">Demo data</Badge><ThemeToggle className="rounded-md" /></div>
        </header>
        <main ref={mainRef} className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-8 lg:px-8 2xl:px-10">{children}</main>
        <footer className="border-t px-6 py-4 text-xs text-muted-foreground">1Oak Capital portal, demonstration build. Names, loans, accounts and figures are example data.</footer>
      </div>
      <Toast />
    </div>
  )
}

// ================================================================ partner portal
function OpportunityCard({ deal, partnerId, onIndicate, onMemo }: { deal: Deal; partnerId: string; onIndicate: () => void; onMemo: () => void }) {
  const s = useStore()
  const cap = dealCapital(s, deal.id)
  const p = s.partners.find((x) => x.id === partnerId)!
  const mine = s.participations.find((x) => x.deal_id === deal.id && x.partner_id === partnerId && x.status !== 'Declined')
  const coupon = partnerCoupon(deal, p)
  const memo = useDealMemo(deal)
  const filled = ((cap.committed + cap.indicated) / deal.loan_amount) * 100
  return (
    <Card className="group flex flex-col overflow-hidden transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg hover:shadow-black/10">
      <div className="relative h-24 overflow-hidden bg-[#232c17]">
        <div aria-hidden className="absolute -right-10 -top-10 size-40 rounded-full bg-primary/30 blur-3xl" />
        <div className="relative flex h-full flex-col justify-between p-4 text-[#fafaf8]">
          <span className="flex items-center justify-between"><Badge className="bg-white/10 text-[#fafaf8]">{deal.stage === 'Escrow' ? 'Closing soon' : deal.stage}</Badge><span className="font-mono text-xs text-[#e4c386]">{deal.term_months} mo · 1st lien</span></span>
          <span className="flex items-center gap-1.5 text-sm"><MapPin className="size-3.5 text-[#e4c386]" />{deal.city}, {deal.state}</span>
        </div>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <p className="font-semibold">{deal.asset_class} {deal.loan_type.toLowerCase()} loan</p>
        <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{deal.summary || 'Full memo available on request.'}</p>
        <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg bg-muted/50 p-3 text-center">
          <div><p className="text-[11px] text-muted-foreground">Loan</p><p className="font-semibold tabular-nums">{fmtUsd(deal.loan_amount)}</p></div>
          <div><p className="text-[11px] text-muted-foreground">LTV</p><p className="font-semibold tabular-nums">{ltv(deal).toFixed(0)}%</p></div>
          <div><p className="text-[11px] text-muted-foreground">Your coupon</p><p className="font-semibold tabular-nums text-primary">{coupon.toFixed(2)}%</p></div>
        </div>
        <MemoSnapshot memo={memo} onOpen={onMemo} />
        {deal.highlights.length > 0 && <ul className="mt-3 grid gap-1">{deal.highlights.slice(0, 2).map((h) => <li key={h} className="flex items-start gap-2 text-xs"><Check className="mt-0.5 size-3.5 shrink-0 text-primary" />{h}</li>)}</ul>}
        <div className="mt-auto pt-4">
          <div className="flex justify-between text-xs text-muted-foreground"><span>{Math.min(100, filled).toFixed(0)}% of the participation filled</span><span>{fmtUsd(Math.max(0, deal.loan_amount - cap.committed - cap.indicated))} open</span></div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary" style={{ width: `${Math.min(100, filled)}%` }} /></div>
          {mine ? <div className="mt-3 flex items-center justify-between rounded-md border border-primary/40 bg-primary/10 px-3 py-2 text-sm"><span>You {mine.status === 'Indicated' ? 'indicated' : 'are'} <span className="font-semibold">{fmtFull(mine.amount)}</span>{mine.status !== 'Indicated' && ` · ${mine.status.toLowerCase()}`}</span>{mine.status === 'Indicated' && <button onClick={onIndicate} className="text-xs text-primary hover:underline">Change</button>}</div>
            : <Btn variant="primary" className="mt-3 w-full" onClick={onIndicate}><Handshake />Indicate interest</Btn>}
        </div>
      </div>
    </Card>
  )
}

function IndicateModal({ deal, partnerId, onClose }: { deal: Deal; partnerId: string; onClose: () => void }) {
  const s = useStore()
  const p = s.partners.find((x) => x.id === partnerId)!
  const t = partnerTotals(s, partnerId)
  const existing = s.participations.find((x) => x.deal_id === deal.id && x.partner_id === partnerId && x.status === 'Indicated')
  const [amount, setAmount] = useState(existing ? String(existing.amount) : String(Math.min(p.max_ticket, Math.max(p.min_ticket, Math.round(deal.loan_amount * 0.2 / 50000) * 50000))))
  const [note, setNote] = useState(existing?.note ?? '')
  const n = num(amount)
  const warn = n < p.min_ticket ? `Below your ${fmtUsd(p.min_ticket)} minimum.` : n > t.available + (existing?.amount ?? 0) ? `More than the ${fmtUsd(t.available)} left in your commitment.` : ''
  return (
    <Modal title="Indicate interest" onClose={onClose}>
      <p className="text-sm text-muted-foreground">{deal.asset_class} {deal.loan_type.toLowerCase()} loan in {deal.city}, {deal.state} · {fmtUsd(deal.loan_amount)}</p>
      <div className="mt-4 grid gap-5">
        <div><label className={labelCls}>Amount you would like to place</label><input value={amount} onChange={(e) => setAmount(e.target.value)} className={inputCls} /><p className="mt-1 text-xs text-muted-foreground">{warn || `${fmtUsd(t.available)} available in your commitment. Monthly at your coupon: about ${fmtFull(Math.round((n * partnerCoupon(deal, p)) / 1200))}.`}</p></div>
        <div><label className={labelCls}>Note to the 1Oak team (optional)</label><textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} className={cn(inputCls, 'h-auto py-2')} /></div>
        <p className="rounded-md bg-muted/60 p-3 text-xs text-muted-foreground">An indication is not binding. The team will confirm your allocation and send the participation agreement. A {p.processing_fee_pct}% processing fee applies at funding.</p>
        <div className="flex justify-end gap-2"><Btn onClick={onClose}>Cancel</Btn><Btn variant="primary" disabled={!n} onClick={() => { s.indicateInterest(deal.id, partnerId, n, note); s.notify('Sent to the 1Oak team'); onClose() }}><Send />Send indication</Btn></div>
      </div>
    </Modal>
  )
}

function IncomeChart({ partnerId }: { partnerId: string }) {
  const s = useStore()
  const cc = useChartColors()
  const data = useMemo(() => {
    const t = partnerTotals(s, partnerId)
    const map = new Map<string, number>()
    for (const e of t.ledger) if (e.kind === 'Interest distribution') map.set(e.date.slice(0, 7), (map.get(e.date.slice(0, 7)) ?? 0) + e.amount)
    const start = new Date().toISOString().slice(0, 8) + '01'
    return Array.from({ length: 15 }, (_, i) => { const m = addMonths(start, i - 11).slice(0, 7); return { month: m, income: map.get(m) ?? 0, future: i > 11 } })
  }, [s, partnerId])
  return (
    <Card>
      <CardHead title="Distributions" desc="Paid and scheduled, by month" />
      <div className="h-[240px] p-2 pt-4 sm:p-5">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ left: 0, right: 8, top: 4, bottom: 0 }}>
            <defs><linearGradient id="gInc" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#e4c386" stopOpacity={0.55} /><stop offset="95%" stopColor="#e4c386" stopOpacity={0.03} /></linearGradient></defs>
            <CartesianGrid vertical={false} stroke={cc.grid} />
            <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={10} tick={{ fill: cc.tick, fontSize: 11 }} tickFormatter={(v: string) => new Date(`${v}-15`).toLocaleDateString('en-US', { month: 'short' })} />
            <YAxis tickLine={false} axisLine={false} width={48} tick={{ fill: cc.tick, fontSize: 11 }} tickFormatter={(v: number) => fmtUsd(v)} />
            <Tooltip cursor={{ stroke: cc.cursor }} contentStyle={cc.tooltip} formatter={(v) => [fmtFull(Number(v)), 'Distributions']} labelFormatter={(v) => new Date(`${v}-15`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })} />
            <Area type="monotone" dataKey="income" stroke="#c49a4c" strokeWidth={1.8} fill="url(#gInc)" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Card>
  )
}

function Statement({ partnerId, limit }: { partnerId: string; limit?: number }) {
  const s = useStore()
  const t = partnerTotals(s, partnerId)
  const rows = limit ? t.ledger.slice(0, limit) : t.ledger
  const loanNo = (dealId: string | null) => s.loans.find((l) => l.deal_id === dealId)?.loan_no ?? ''
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] text-sm">
        <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="pb-2 font-medium">Date</th><th className="pb-2 font-medium">Activity</th><th className="pb-2 font-medium">Loan</th><th className="pb-2 font-medium">Status</th><th className="pb-2 text-right font-medium">Amount</th></tr></thead>
        <tbody className="divide-y">
          {rows.map((e) => <tr key={e.id}><td className="py-2 text-xs text-muted-foreground">{fmtDate(e.date)}</td><td className="py-2">{e.kind}<span className="block text-xs text-muted-foreground">{e.memo}</span></td><td className="py-2 font-mono text-xs">{loanNo(e.deal_id)}</td><td className="py-2"><Badge tone={e.status === 'Paid' ? 'muted' : e.status === 'Due' ? 'red' : 'outline'}>{e.status}</Badge></td><td className={cn('py-2 text-right tabular-nums', e.amount > 0 && 'text-emerald-700 dark:text-emerald-300')}>{e.amount > 0 ? '+' : ''}{fmtFull(e.amount)}</td></tr>)}
        </tbody>
      </table>
      {rows.length === 0 && <Empty>No activity yet. It appears here as soon as your first position funds.</Empty>}
    </div>
  )
}

function Positions({ partnerId }: { partnerId: string }) {
  const s = useStore()
  const t = partnerTotals(s, partnerId)
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-sm">
        <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="pb-2 font-medium">Loan</th><th className="pb-2 text-right font-medium">Your position</th><th className="pb-2 text-right font-medium">Coupon</th><th className="pb-2 text-right font-medium">Monthly</th><th className="pb-2 pl-3 font-medium">Status</th><th className="pb-2 text-right font-medium">Maturity</th></tr></thead>
        <tbody className="divide-y">
          {t.parts.filter((x) => x.status !== 'Declined').map((x) => {
            const d = s.deals.find((y) => y.id === x.deal_id)
            const ln = s.loans.find((l) => l.deal_id === x.deal_id)
            const late = ln?.payments.some((p) => p.status === 'Late')
            return (
              <tr key={x.id}>
                <td className="py-2.5"><span className="font-medium">{d?.asset_class} · {d?.city}, {d?.state}</span><span className="block text-xs text-muted-foreground">{ln?.loan_no ?? 'In the pipeline'} · {d?.loan_type} · {d ? `${ltv(d).toFixed(0)}% LTV` : ''}</span></td>
                <td className="py-2.5 text-right tabular-nums">{fmtFull(x.amount)}</td>
                <td className="py-2.5 text-right tabular-nums">{x.partner_rate}%</td>
                <td className="py-2.5 text-right tabular-nums text-muted-foreground">{x.status === 'Funded' ? fmtFull(Math.round((x.amount * x.partner_rate) / 1200)) : 'n/a'}</td>
                <td className="py-2.5 pl-3"><Badge tone={x.status === 'Funded' ? (late ? 'red' : 'green') : x.status === 'Indicated' ? 'gold' : 'muted'}>{x.status === 'Funded' && late ? 'Payment late' : x.status === 'Funded' ? 'Performing' : x.status}</Badge></td>
                <td className="py-2.5 text-right text-xs text-muted-foreground">{ln && ln.status !== 'Escrow' ? fmtDate(ln.maturity) : ln ? `Closes ${fmtShort(ln.close_date)}` : 'n/a'}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export function PartnerPortal({ partnerId, onSignOut }: { partnerId: string; onSignOut: () => void }) {
  const s = useStore()
  const p = s.partners.find((x) => x.id === partnerId)
  const [indicate, setIndicate] = useState<Deal | null>(null)
  const [memo, setMemo] = useState<Deal | null>(null)
  if (!p) return null
  const t = partnerTotals(s, p.id)
  const stream = s.deals.filter((d) => d.shared_with.includes(p.id) && ['Intake', 'Qualified', 'Submitted', 'Escrow'].includes(d.stage))
  const fresh = stream.filter((d) => !s.participations.some((x) => x.deal_id === d.id && x.partner_id === p.id)).length
  const nav: NavItem[] = [
    { key: 'home', label: 'Dashboard', icon: LayoutDashboard },
    { key: 'opportunities', label: 'Opportunities', icon: Handshake, badge: fresh },
    { key: 'positions', label: 'Positions', icon: Briefcase },
    { key: 'statements', label: 'Statements', icon: BarChart3 },
  ]
  const byAsset = ASSET_CLASSES.map((a) => ({ a, v: t.parts.filter((x) => x.status === 'Funded' && s.deals.find((d) => d.id === x.deal_id)?.asset_class === a).reduce((sum, x) => sum + x.amount, 0) })).filter((x) => x.v > 0)
  const cards = (list: Deal[]) => list.length ? <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">{list.map((d) => <OpportunityCard key={d.id} deal={d} partnerId={p.id} onIndicate={() => setIndicate(d)} onMemo={() => setMemo(d)} />)}</div> : <Empty>No open opportunities right now. New ones appear here as soon as the 1Oak team shares them.</Empty>
  return (
    <PortalFrame title={p.name} sub="Partner portal" person={p.contact} nav={nav} onSignOut={onSignOut}>
      {s.portalView === 'home' && (
        <div>
          <PageHead title="Welcome back," name={p.contact} desc="Your capital with 1Oak, and the loans we've opened to you." />
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Your commitment" value={fmtUsd(p.commitment)} foot={`${fmtUsd(t.available)} available to place`} sub={`${fmtUsd(t.committed + t.indicated)} allocated, not yet funded`} />
            <StatCard label="Funded in loans" value={fmtUsd(t.funded)} trend={t.wavg ? `${t.wavg.toFixed(2)}%` : undefined} foot={`${t.parts.filter((x) => x.status === 'Funded').length} performing positions`} sub="Weighted coupon shown above" />
            <StatCard label="Next distribution" value={t.nextDate ? fmtFull(t.nextAmount) : 'None'} foot={t.nextDate ? `${fmtDate(t.nextDate)} by ${p.payout.method}` : 'After your first funding'} sub={p.payout.bank ? `To ${p.payout.bank} ${mask(p.payout.account)}` : 'Payout account pending'} />
            <StatCard label="Income received" value={fmtFull(t.paidIncome)} foot={`${fmtFull(Math.round(t.monthlyIncome))} per month now`} sub={`${fmtFull(t.fees)} in processing fees to date`} />
          </div>
          <div className="mt-6 flex items-end justify-between"><h2 className="text-base font-semibold">Opportunity stream</h2><button onClick={() => s.setPortalView('opportunities')} className="text-xs text-primary hover:underline">See all {stream.length}</button></div>
          <div className="mt-3">{cards(stream.slice(0, 3))}</div>
          <div className="mt-6 grid gap-5 xl:grid-cols-[1.6fr_1fr]">
            <IncomeChart partnerId={p.id} />
            <Card>
              <CardHead title="Allocation" desc="Funded capital by asset class" />
              <ul className="grid gap-3 p-6">
                {byAsset.map(({ a, v }) => <li key={a} className="text-sm"><span className="flex justify-between"><span>{a}</span><span className="tabular-nums">{fmtUsd(v)}</span></span><span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-muted"><span className="block h-full bg-primary" style={{ width: `${(v / Math.max(1, t.funded)) * 100}%` }} /></span></li>)}
                {byAsset.length === 0 && <li className="text-sm text-muted-foreground">Nothing funded yet.</li>}
              </ul>
            </Card>
          </div>
          <Card className="mt-4"><CardHead title="Recent statement activity" action={<button onClick={() => s.setPortalView('statements')} className="text-xs text-primary hover:underline">Full statement</button>} /><div className="p-6 pt-3"><Statement partnerId={p.id} limit={6} /></div></Card>
        </div>
      )}
      {s.portalView === 'opportunities' && <div><PageHead title="Opportunities" desc="First-lien loans the 1Oak team has opened to you. Indicate an amount and we'll confirm your allocation." />{cards(stream)}</div>}
      {s.portalView === 'positions' && <div><PageHead title="Positions" desc="Every loan your capital is in, or allocated to." /><Card className="p-6"><Positions partnerId={p.id} /></Card></div>}
      {s.portalView === 'statements' && (
        <div>
          <PageHead title="Statements" desc="A live mirror of your account in 1Oak's books: fundings, fees, distributions paid and scheduled."><Btn onClick={() => s.notify('Demo: the PDF statement would download here')}><FileText />Download PDF</Btn></PageHead>
          <div className="mb-4 grid gap-5 sm:grid-cols-3">
            <StatCard label="Capital funded" value={fmtFull(t.funded)} foot="Outstanding principal" sub="Across performing loans" />
            <StatCard label="Distributions paid" value={fmtFull(t.paidIncome)} foot="Since inception" sub="Interest pass-through" />
            <StatCard label="Fees" value={fmtFull(t.fees)} foot={`${p.processing_fee_pct}% at each funding`} sub="Deducted at funding" />
          </div>
          <Card className="p-6"><Statement partnerId={p.id} /></Card>
          <Card className="mt-4 p-6 text-sm"><p className="flex items-center gap-2 font-medium"><ShieldCheck className="size-4 text-primary" />Payout account</p><p className="mt-1 text-muted-foreground">{p.payout.method} to {p.payout.bank || 'an account not yet on file'} {p.payout.account && mask(p.payout.account)}. {p.payout.verified ? 'Verified by call-back.' : 'Awaiting verification by call-back; changes are only accepted by phone.'}</p></Card>
        </div>
      )}
      {memo && <MemoModal deal={memo} partner={p} onClose={() => setMemo(null)} onIndicate={() => setIndicate(memo)} />}
      {indicate && <IndicateModal deal={indicate} partnerId={p.id} onClose={() => setIndicate(null)} />}
    </PortalFrame>
  )
}

// ================================================================ client portal
function ClientLoanCard({ loan }: { loan: Loan }) {
  const s = useStore()
  const deal = s.deals.find((d) => d.id === loan.deal_id)
  const np = nextPayment(loan)
  const done = loan.escrow.filter((e) => e.done).length
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 border-b px-6 py-4">
        <div className="min-w-0 flex-1"><p className="flex items-center gap-2 font-semibold">{deal?.property}<Badge tone={loan.status === 'Escrow' ? 'gold' : loan.status === 'Paid off' ? 'muted' : 'green'}>{loan.status === 'Escrow' ? 'Closing' : loan.status}</Badge></p><p className="text-sm text-muted-foreground">Loan {loan.loan_no} · {deal?.city}, {deal?.state}</p></div>
      </div>
      <div className="grid gap-px bg-border sm:grid-cols-4">
        {[['Balance', fmtFull(loanBalance(loan))], ['Rate', `${loan.rate}% interest only`], [loan.status === 'Escrow' ? 'Target closing' : 'Next payment', loan.status === 'Escrow' ? fmtDate(loan.close_date) : np ? `${fmtFull(np.interest + np.principal)} · ${fmtShort(np.due)}` : 'Paid in full'], ['Maturity', fmtDate(loan.maturity)]].map(([k, v]) => <div key={k} className="bg-card px-6 py-3"><p className="text-xs text-muted-foreground">{k}</p><p className="font-semibold tabular-nums">{v}</p></div>)}
      </div>
      {loan.status === 'Escrow' && (
        <div className="p-6">
          <p className="mb-2 flex justify-between text-sm font-medium">Closing checklist<span className="text-xs font-normal text-muted-foreground">{done} of {loan.escrow.length} complete</span></p>
          <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary" style={{ width: `${(done / loan.escrow.length) * 100}%` }} /></div>
          <ul className="grid gap-1 sm:grid-cols-2">{loan.escrow.map((e) => <li key={e.key} className="flex items-center gap-2 text-sm"><span className={cn('flex size-4 shrink-0 items-center justify-center rounded-full border', e.done ? 'border-emerald-oak bg-emerald-oak text-white' : 'border-input')}>{e.done && <Check className="size-2.5" strokeWidth={3} />}</span><span className={cn(e.done && 'text-muted-foreground')}>{e.label}</span>{!e.done && e.party === 'Borrower' && <Badge tone="gold" className="ml-auto">Needed from you</Badge>}</li>)}</ul>
        </div>
      )}
      {loan.status !== 'Escrow' && loan.status !== 'Paid off' && <div className="px-6 py-3 text-xs text-muted-foreground">{loan.borrower_bank.autopay ? `Autopay on: ${loan.borrower_bank.bank} ${mask(loan.borrower_bank.account)} is debited on the 1st.` : 'Autopay is off. Payments are due on the 1st by ACH or wire.'} {loan.extension.options - loan.extension.used > 0 && `${loan.extension.options - loan.extension.used} extension option${loan.extension.options - loan.extension.used === 1 ? '' : 's'} of ${loan.extension.months} months available (${loan.extension.fee_pct}% fee). Maturity in ${daysUntil(loan.maturity)} days.`}</div>}
    </Card>
  )
}

function SubmitDeal({ clientId }: { clientId: string }) {
  const s = useStore()
  const c = s.clients.find((x) => x.id === clientId)!
  const [f, setF] = useState({ property: '', city: '', state: '', amount: '', asset: 'Multifamily', type: 'Bridge', message: '' })
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const [sent, setSent] = useState(false)
  if (sent) return <Card className="mx-auto max-w-xl p-8 text-center"><Check className="mx-auto size-8 text-primary" /><p className="mt-3 font-medium">Received. Thank you.</p><p className="mt-1 text-sm text-muted-foreground">Your 1Oak contact will follow up within one business day.</p><Btn className="mt-4" onClick={() => { setSent(false); setF({ ...f, property: '', amount: '', message: '' }) }}>Submit another</Btn></Card>
  return (
    <Card className="mx-auto max-w-2xl">
      <CardHead title="Submit a new deal" desc="It goes straight to the 1Oak team's leads inbox." />
      <div className="grid gap-5 p-6 sm:grid-cols-2">
        <div className="sm:col-span-2"><label className={labelCls}>Property address</label><input value={f.property} onChange={set('property')} className={inputCls} /></div>
        <div className="grid grid-cols-[1fr_72px] gap-3"><div><label className={labelCls}>City</label><input value={f.city} onChange={set('city')} className={inputCls} /></div><div><label className={labelCls}>State</label><input value={f.state} onChange={set('state')} className={inputCls} /></div></div>
        <div><label className={labelCls}>Loan amount requested</label><input value={f.amount} onChange={set('amount')} placeholder="$" className={inputCls} /></div>
        <div><label className={labelCls}>Asset class</label><select value={f.asset} onChange={set('asset')} className={inputCls}>{ASSET_CLASSES.map((a) => <option key={a}>{a}</option>)}</select></div>
        <div><label className={labelCls}>Loan type</label><select value={f.type} onChange={set('type')} className={inputCls}>{LOAN_TYPES.map((a) => <option key={a}>{a}</option>)}</select></div>
        <div className="sm:col-span-2"><label className={labelCls}>Tell us about the deal</label><textarea value={f.message} onChange={set('message')} rows={3} className={cn(inputCls, 'h-auto py-2')} /></div>
        <div className="flex justify-end sm:col-span-2"><Btn variant="primary" disabled={!f.property || !num(f.amount)} onClick={() => { s.addInbox({ name: c.contact, company: c.name, email: c.email, phone: c.phone, source: 'Manual', affiliate_id: null, loan_amount: num(f.amount), asset_class: f.asset, loan_type: f.type, city: f.city, state: f.state.toUpperCase(), message: `${f.property}. ${f.message} (Submitted from the client portal)` }); setSent(true) }}><Send />Submit deal</Btn></div>
      </div>
    </Card>
  )
}

export function ClientPortal({ clientId, onSignOut }: { clientId: string; onSignOut: () => void }) {
  const s = useStore()
  const c = s.clients.find((x) => x.id === clientId)
  if (!c) return null
  const loans = s.loans.filter((l) => l.client_id === c.id)
  const active = loans.filter((l) => l.status !== 'Paid off')
  const draws = active.flatMap((l) => l.draws.map((d) => ({ l, d })))
  const docs = s.docs.filter((d) => loans.some((l) => l.deal_id === d.deal_id))
  const submitted = s.deals.filter((d) => d.client_id === c.id && !loans.some((l) => l.deal_id === d.id) && ['Intake', 'Qualified', 'Submitted'].includes(d.stage))
  const np = active.map(nextPayment).filter(Boolean).sort((a, b) => a!.due.localeCompare(b!.due))[0]
  const nav: NavItem[] = [
    { key: 'home', label: 'Dashboard', icon: LayoutDashboard },
    { key: 'loans', label: 'My loans', icon: Wallet },
    { key: 'draws', label: 'Draws', icon: Hammer, badge: draws.filter((x) => x.d.status === 'Approved').length },
    { key: 'documents', label: 'Documents', icon: FileText },
    { key: 'submit', label: 'Submit a deal', icon: Send },
  ]
  const holdback = active.reduce((a, l) => a + l.holdback, 0)
  const drawn = active.reduce((a, l) => a + drawnHoldback(l), 0)
  return (
    <PortalFrame title={c.name} sub="Client portal" person={c.contact} nav={nav} onSignOut={onSignOut}>
      {s.portalView === 'home' && (
        <div>
          <PageHead title="Hello," name={c.contact} desc="Your loans with 1Oak Capital at a glance." />
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Outstanding balance" value={fmtUsd(active.reduce((a, l) => a + loanBalance(l), 0))} foot={`${active.length} active loan${active.length === 1 ? '' : 's'}`} sub={`${loans.filter((l) => l.status === 'Paid off').length} paid off`} />
            <StatCard label="Next payment" value={np ? fmtFull(np.interest + np.principal) : 'None'} up={np?.status !== 'Late'} foot={np ? `${np.status === 'Late' ? 'Late, was due' : 'Due'} ${fmtDate(np.due)}` : 'Nothing due'} sub="Interest only, due on the 1st" />
            <StatCard label="Construction holdback" value={fmtUsd(holdback - drawn)} foot={`${fmtUsd(drawn)} drawn of ${fmtUsd(holdback)}`} sub="Available to draw" />
            <StatCard label="In the pipeline" value={String(submitted.length)} foot={submitted.length ? fmtUsd(submitted.reduce((a, d) => a + d.loan_amount, 0)) : 'Nothing under review'} sub="Deals 1Oak is reviewing for you" />
          </div>
          <h2 className="mb-3 mt-6 text-base font-semibold">Your loans</h2>
          <div className="grid gap-5">{active.map((l) => <ClientLoanCard key={l.id} loan={l} />)}{active.length === 0 && <Empty>No active loans.</Empty>}</div>
          {submitted.length > 0 && <Card className="mt-4"><CardHead title="Deals under review" /><ul className="divide-y p-2 pt-3">{submitted.map((d) => <li key={d.id} className="flex items-center gap-3 px-3 py-2.5 text-sm"><span className="flex-1 font-medium">{d.property}</span><span className="tabular-nums">{fmtUsd(d.loan_amount)}</span><Badge tone="outline">{d.stage === 'Intake' ? 'Received' : d.stage === 'Qualified' ? 'In review' : 'Terms in progress'}</Badge></li>)}</ul></Card>}
        </div>
      )}
      {s.portalView === 'loans' && (
        <div>
          <PageHead title="My loans" desc="Balances, payment history and maturity for every loan." />
          <div className="grid gap-5">
            {loans.map((l) => (
              <div key={l.id} className="grid gap-3">
                <ClientLoanCard loan={l} />
                {l.payments.length > 0 && <Card className="p-6"><p className="mb-2 flex items-center gap-2 text-sm font-medium"><CalendarClock className="size-4 text-primary" />Payment history · {l.loan_no}</p><ul className="grid max-h-60 gap-1 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">{l.payments.map((p) => <li key={p.id} className="flex items-center justify-between rounded-md border px-3 py-1.5 text-xs"><span>{fmtDate(p.due)}</span><span className="tabular-nums">{fmtFull(p.interest + p.principal)}</span><Badge tone={p.status === 'Paid' ? 'green' : p.status === 'Late' ? 'red' : p.status === 'Due' ? 'gold' : 'outline'}>{p.status}</Badge></li>)}</ul></Card>}
              </div>
            ))}
          </div>
        </div>
      )}
      {s.portalView === 'draws' && (
        <div>
          <PageHead title="Draws" desc="Request funds from your holdback as work is completed. 1Oak schedules an inspection, then funds." />
          {draws.length ? (
            <Card className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="px-6 py-2.5 font-medium">#</th><th className="px-3 py-2.5 font-medium">Work</th><th className="px-3 py-2.5 font-medium">Loan</th><th className="px-3 py-2.5 text-right font-medium">Amount</th><th className="px-3 py-2.5 font-medium">Status</th><th /></tr></thead>
                <tbody className="divide-y">
                  {draws.map(({ l, d }) => (
                    <tr key={d.id}>
                      <td className="px-6 py-3 text-muted-foreground">{d.n}</td>
                      <td className="px-3 py-3">{d.line}<span className="block text-xs text-muted-foreground">{d.funded_on ? `Funded ${fmtDate(d.funded_on)}` : `Planned ${fmtDate(d.target)}`}</span></td>
                      <td className="px-3 py-3 font-mono text-xs">{l.loan_no}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{fmtFull(d.amount)}</td>
                      <td className="px-3 py-3"><Badge tone={d.status === 'Funded' ? 'green' : d.status === 'Scheduled' ? 'outline' : 'gold'}>{d.status}</Badge></td>
                      <td className="pr-4 text-right">{d.status === 'Scheduled' && l.status !== 'Escrow' && <Btn size="sm" variant="primary" onClick={() => { s.setDrawStatus(l.id, d.id, 'Requested', 'Requested from the client portal'); s.pushAlert(`${c.name} requested draw ${d.n} (${fmtUsd(d.amount)}) on ${l.loan_no}`, l.deal_id, c.contact); s.notify('Draw requested. 1Oak will schedule the inspection.') }}>Request draw</Btn>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          ) : <Empty>Your loans have no draw schedule.</Empty>}
        </div>
      )}
      {s.portalView === 'documents' && (
        <div>
          <PageHead title="Documents" desc="Upload what the closing checklist asks for, and find your loan documents." />
          <div className="grid gap-5 lg:grid-cols-2">
            {loans.filter((l) => l.status !== 'Paid off').map((l) => (
              <Card key={l.id}>
                <CardHead title={l.loan_no} desc={s.deals.find((d) => d.id === l.deal_id)?.property} action={<label className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-md bg-primary px-3 text-[13px] font-medium text-primary-foreground"><Upload className="size-4" />Upload<input type="file" multiple className="sr-only" onChange={(e) => { const fs = e.target.files; if (fs) { for (const f of Array.from(fs)) s.addDoc(l.deal_id, f.name, 'Borrower Information', `${Math.max(1, Math.round(f.size / 1e3))} KB`); s.pushAlert(`${c.name} uploaded ${fs.length} document${fs.length === 1 ? '' : 's'} to ${l.loan_no}`, l.deal_id, c.contact); s.notify('Uploaded. The 1Oak team has been notified.') } e.target.value = '' }} /></label>} />
                <ul className="divide-y p-6 pt-3">{docs.filter((d) => d.deal_id === l.deal_id).map((d) => <li key={d.id} className="flex items-center gap-3 py-2 text-sm"><FileText className="size-4 text-primary" /><span className="flex-1 truncate">{d.name}</span><span className="text-xs text-muted-foreground">{d.category}</span></li>)}{!docs.some((d) => d.deal_id === l.deal_id) && <li className="py-3 text-sm text-muted-foreground">No documents yet.</li>}</ul>
              </Card>
            ))}
          </div>
        </div>
      )}
      {s.portalView === 'submit' && <SubmitDeal clientId={c.id} />}
    </PortalFrame>
  )
}

// Which portal to show for an access (sign-in or a team member's preview)
export function OutsidePortal() {
  const s = useStore()
  const a = s.preview ?? s.access
  const exit = s.preview ? s.endPreview : s.signOut
  const who = a?.kind === 'partner' ? s.partners.find((p) => p.id === a.id)?.name : a?.kind === 'client' ? s.clients.find((c) => c.id === a.id)?.name : a?.kind === 'affiliate' ? s.affiliates.find((x) => x.id === a.id)?.company : ''
  return (
    <>
      {s.preview && <div className="fixed inset-x-0 top-0 z-[60] h-8"><PreviewBanner who={who ?? ''} onExit={s.endPreview} /></div>}
      <div className={cn(s.preview && 'pt-8')}>
        {a?.kind === 'partner' ? <PartnerPortal partnerId={a.id} onSignOut={exit} /> : a?.kind === 'client' ? <ClientPortal clientId={a.id} onSignOut={exit} /> : a?.kind === 'affiliate' ? <AffiliatePortal affiliateId={a.id} onSignOut={exit} /> : null}
      </div>
    </>
  )
}
