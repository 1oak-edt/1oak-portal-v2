// The deal memo a partner opens from their opportunity stream: a synopsis, the key metrics, and a strength and
// confidence rating behind each part of the credit. Worked out from the deal's underwriting (see orig/dealMemo).
import { useMemo, type ReactNode } from 'react'
import { AlertTriangle, BadgeCheck, Building2, Calculator, Check, CircleDot, FileSearch, Gauge, Handshake, Info, Landmark, LineChart, MapPin, ShieldCheck, TrendingUp, Users } from 'lucide-react'
import { fmtFull, fmtUsd, type Deal, type Partner } from '../data/model'
import { dealCapital, useStore } from '../store'
import { Btn, Modal } from '../ui'
import { CONFIDENCE_HELP, dealMemo, scoreLabel, type Confidence, type DealMemo, type Factor } from '../orig/dealMemo'
import { cn } from '@/lib/utils'

export function useDealMemo(deal: Deal): DealMemo {
  const s = useStore()
  return useMemo(() => dealMemo(deal, s.docs), [deal, s.docs])
}

// Partner coupon: their target plus a little, never more than the note rate less 1Oak's servicing spread
export const partnerCoupon = (deal: Deal, p: Partner) => Math.min(p.target_yield + 0.5, deal.rate - p.servicing_spread)

const FACTOR_ICON: Record<Factor['key'], typeof Gauge> = { collateral: ShieldCheck, valuation: Calculator, cashflow: LineChart, market: MapPin, sponsor: Users, diligence: FileSearch }
const tone = (n: number) => (n >= 80 ? 'bg-emerald-oak' : n >= 65 ? 'bg-[#7fa35b]' : n >= 50 ? 'bg-primary' : 'bg-[#d2452c]')
const toneText = (n: number) => (n >= 80 ? 'text-emerald-oak' : n >= 65 ? 'text-[#6c8f48] dark:text-[#9cc277]' : n >= 50 ? 'text-primary' : 'text-[#c23b22] dark:text-[#ef7a5f]')
const CONF_STYLE: Record<Confidence, string> = {
  Verified: 'border-emerald-oak/40 bg-emerald-oak/10 text-emerald-oak',
  Underwritten: 'border-primary/40 bg-primary/10 text-primary',
  Indicative: 'border-foreground/15 bg-foreground/[0.04] text-muted-foreground',
}
const pct = (n: number | null, d = 0) => (n == null ? '—' : `${n.toFixed(d)}%`)
const x2 = (n: number | null) => (n == null ? '—' : `${n.toFixed(2)}x`)

// ---------------------------------------------------------------- small pieces
export function GradeRing({ memo, size = 56, className, onDark }: { memo: DealMemo; size?: number; className?: string; onDark?: boolean }) {
  const r = size / 2 - 4
  const c = 2 * Math.PI * r
  return (
    <div className={cn('relative shrink-0', className)} style={{ width: size, height: size }} title={`Strength ${memo.strength}/100 · ${memo.verdict}`}>
      <svg viewBox={`0 0 ${size} ${size}`} className="-rotate-90" width={size} height={size} aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={4} className={onDark ? 'stroke-white/15' : 'stroke-foreground/10'} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={4} strokeLinecap="round" strokeDasharray={`${(memo.strength / 100) * c} ${c}`} className={cn('transition-all duration-700', memo.strength >= 80 ? 'stroke-emerald-oak' : memo.strength >= 65 ? 'stroke-[#7fa35b]' : memo.strength >= 50 ? 'stroke-primary' : 'stroke-[#d2452c]')} />
      </svg>
      <span className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span className={cn('font-semibold tracking-tight', size >= 64 ? 'text-xl' : 'text-base', onDark && 'text-[#fafaf8]')}>{memo.grade}</span>
        <span className={cn('mt-0.5 text-[9px] tabular-nums', onDark ? 'text-[#fafaf8]/60' : 'text-muted-foreground')}>{memo.strength}</span>
      </span>
    </div>
  )
}

export function ConfidenceChip({ c, className }: { c: Confidence; className?: string }) {
  const Icon = c === 'Verified' ? BadgeCheck : c === 'Underwritten' ? Calculator : CircleDot
  return <span title={CONFIDENCE_HELP[c]} className={cn('inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide', CONF_STYLE[c], className)}><Icon className="size-3" />{c}</span>
}

function Bar({ value, className }: { value: number; className?: string }) {
  return <span className={cn('block h-1.5 overflow-hidden rounded-full bg-foreground/[0.07]', className)}><span className={cn('block h-full rounded-full transition-all duration-700', tone(value))} style={{ width: `${Math.max(4, value)}%` }} /></span>
}

// ---------------------------------------------------------------- on the opportunity card
export function MemoSnapshot({ memo, onOpen }: { memo: DealMemo; onOpen: () => void }) {
  return (
    <div className="mt-3 rounded-lg border p-3">
      <div className="flex items-center gap-3">
        <GradeRing memo={memo} size={48} />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-sm font-semibold">{memo.verdict}<span className={cn('text-xs font-medium', toneText(memo.strength))}>{memo.strength}/100</span></p>
          <p className="mt-0.5 text-xs text-muted-foreground">Data confidence <span className="font-medium text-foreground">{memo.confidence}%</span></p>
          <span className="mt-1.5 flex gap-0.5" aria-label="Factor strengths">
            {memo.factors.map((f) => <span key={f.key} title={`${f.label}: ${f.score}/100 (${f.confidence})`} className={cn('h-1.5 flex-1 rounded-full', tone(f.score))} />)}
          </span>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
        <div><p className="text-muted-foreground">DSCR</p><p className="font-semibold tabular-nums">{x2(memo.dscr)}</p></div>
        <div><p className="text-muted-foreground">Debt yield</p><p className="font-semibold tabular-nums">{pct(memo.debtYield, 1)}</p></div>
        <div><p className="text-muted-foreground">Cushion</p><p className="font-semibold tabular-nums">{pct(memo.cushion)}</p></div>
      </div>
      <Btn size="sm" className="mt-3 w-full" onClick={onOpen}><FileSearch />View deal memo</Btn>
    </div>
  )
}

// ---------------------------------------------------------------- the full memo
export function Section({ icon: Icon, title, desc, children, className }: { icon: typeof Gauge; title: string; desc?: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn('rounded-xl border bg-card', className)}>
      <header className="flex items-start gap-2.5 border-b px-5 py-3.5"><Icon className="mt-0.5 size-4 shrink-0 text-primary" /><div><h3 className="text-sm font-semibold">{title}</h3>{desc && <p className="text-xs text-muted-foreground">{desc}</p>}</div></header>
      <div className="p-5">{children}</div>
    </section>
  )
}

export function Metric({ label, value, sub, warn }: { label: string; value: string; sub?: string; warn?: boolean }) {
  return (
    <div className="rounded-lg bg-gradient-to-br from-primary/[0.06] to-transparent p-3">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className={cn('mt-0.5 text-lg font-semibold tabular-nums tracking-tight', warn && 'text-[#c23b22] dark:text-[#ef7a5f]')}>{value}</p>
      {sub && <p className="text-[11px] text-muted-foreground">{sub}</p>}
    </div>
  )
}

// internal: the same memo for the 1Oak team (the internal Deal Memo tab puts the full underwriting under it). Names the
// borrower and sponsors, and drops the partner-only wording.
export function MemoBody({ deal, partner, internal }: { deal: Deal; partner?: Partner; internal?: boolean }) {
  const s = useStore()
  const m = useDealMemo(deal)
  const cap = dealCapital(s, deal.id)
  const coupon = partner ? partnerCoupon(deal, partner) : null
  const ticket = partner ? Math.min(partner.max_ticket, Math.max(partner.min_ticket, Math.round((deal.loan_amount * 0.2) / 50000) * 50000)) : null
  const filled = Math.min(100, ((cap.committed + cap.indicated) / deal.loan_amount) * 100)
  const land = m.dscr == null
  const equity = m.equity ?? 0
  const stack = equity + deal.loan_amount
  return (
    <div className="grid gap-4">
      {/* header band */}
      <div className="relative overflow-hidden rounded-xl bg-[#232c17] p-5 text-[#fafaf8]">
        <div aria-hidden className="absolute -right-16 -top-20 size-64 rounded-full bg-[#c9a55a]/25 blur-3xl" />
        <div className="relative flex flex-wrap items-center gap-5">
          <GradeRing memo={m} size={76} onDark />
          <div className="min-w-0 flex-1">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#e4c386]">{internal ? 'Internal credit memo · confidential' : '1Oak credit view'} · {deal.stage === 'Escrow' ? 'Closing' : deal.stage}</p>
            <h2 className="mt-1 text-xl font-semibold tracking-tight">{internal ? `${deal.borrower} · ${deal.property}, ${deal.city}, ${deal.state}` : `${deal.asset_class} ${deal.loan_type.toLowerCase()} loan · ${deal.city}, ${deal.state}`}</h2>
            {internal && <p className="mt-0.5 text-sm text-[#fafaf8]/75">{deal.asset_class} {deal.loan_type.toLowerCase()} loan · originated by {deal.assigned_to || 'unassigned'}</p>}
            <p className="mt-1 text-sm text-[#fafaf8]/75">{fmtFull(deal.loan_amount)} first lien · {deal.term_months} months · {m.verdict.toLowerCase()} ({m.strength}/100) · data confidence {m.confidence}%</p>
          </div>
          {coupon != null && <div className="rounded-lg border border-[#e4c386]/30 bg-white/5 px-4 py-2.5 text-right"><p className="text-[11px] text-[#fafaf8]/70">Your coupon</p><p className="text-2xl font-semibold tabular-nums text-[#e4c386]">{coupon.toFixed(2)}%</p></div>}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <div className="grid content-start gap-4">
        <Section icon={Building2} title="Synopsis" desc="The deal in brief, from 1Oak's underwriting">
          <div className="grid gap-3 text-sm leading-relaxed">{m.synopsis.map((p, i) => <p key={i}>{p}</p>)}</div>
          {deal.highlights.length > 0 && <ul className="mt-4 grid gap-1.5 border-t pt-3">{deal.highlights.map((h) => <li key={h} className="flex items-start gap-2 text-sm"><Check className="mt-0.5 size-4 shrink-0 text-emerald-oak" />{h}</li>)}</ul>}
        </Section>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
            <Metric label="Underwritten value" value={fmtUsd(m.value)} sub={m.perUnit ? `${fmtUsd(m.perUnit)} / unit` : m.valuePsf ? `$${Math.round(m.valuePsf)} / SF` : m.r.valueBasisLabel} />
            <Metric label="Loan to value" value={pct(m.ltv, 1)} sub={`${pct(m.stabilizedLtv, 1)} stabilized`} warn={m.ltv > 72} />
            <Metric label={land ? 'Income' : 'DSCR in place'} value={land ? 'Land' : x2(m.dscr)} sub={land ? `${m.reserveMonths} mo reserve` : `${x2(m.dscrProforma)} pro forma`} warn={!land && (m.dscr ?? 0) < 1} />
            <Metric label="Debt yield" value={land ? '—' : pct(m.debtYield, 1)} sub={land ? 'No income' : `${pct(m.debtYieldProforma, 1)} pro forma`} />
            <Metric label="NOI in place" value={land ? '—' : fmtUsd(m.noi)} sub={land ? '' : `${fmtUsd(m.noiProforma)} pro forma`} />
            <Metric label="Sale comps" value={`${m.compCount}`} sub={m.compPsf ? `avg $${Math.round(m.compPsf)}/SF${m.compCap ? ` · ${m.compCap.toFixed(2)}% cap` : ''}` : 'Land sales'} />
            <Metric label="Sponsor equity" value={m.equity != null ? fmtUsd(m.equity) : '—'} sub={m.equityPct != null ? `${pct(m.equityPct)} of capitalization` : 'Refinance: equity is in the property'} />
            <Metric label="Market" value={m.vacancy != null ? `${m.vacancy.toFixed(1)}% vac.` : '—'} sub={m.rentGrowth != null ? `Rents ${m.rentGrowth >= 0 ? '+' : ''}${m.rentGrowth.toFixed(1)}% YoY` : `${deal.city}, ${deal.state}`} />
          </div>
        </div>
        <Section icon={Gauge} title="Strength & confidence" desc="Strength: how good the factor is. Confidence: how firm the data behind it is.">
          <ul className="grid gap-3.5">
            {m.factors.map((f) => {
              const Icon = FACTOR_ICON[f.key]
              return (
                <li key={f.key}>
                  <div className="flex items-center gap-2 text-sm">
                    <Icon className="size-3.5 shrink-0 text-muted-foreground" />
                    <span className="truncate font-medium">{f.label}</span>
                    <span className="ml-auto flex items-center gap-2"><ConfidenceChip c={f.confidence} /><span className={cn('w-[84px] whitespace-nowrap text-right text-xs font-semibold tabular-nums', toneText(f.score))}>{f.score} · {scoreLabel(f.score)}</span></span>
                  </div>
                  <Bar value={f.score} className="mt-1.5" />
                  <p className="mt-1 text-xs text-muted-foreground"><span className="font-medium text-foreground">{f.headline}.</span> {f.detail}</p>
                </li>
              )
            })}
          </ul>
          <p className="mt-4 flex items-start gap-1.5 border-t pt-3 text-[11px] text-muted-foreground"><Info className="mt-px size-3 shrink-0" />Weighted: collateral 28%, cash flow 20%, sponsor & exit 16%, valuation 14%, diligence 12%, market 10%. Ratings update as the file moves through diligence.</p>
        </Section>
      </div>


      <div className="grid gap-4 lg:grid-cols-2">
        <Section icon={Landmark} title={internal ? 'Capital position' : 'Where your capital sits'} desc="First lien: every dollar of sponsor equity is lost before ours">
          <div className="flex h-36 gap-3">
            <div className="flex w-24 flex-col overflow-hidden rounded-lg border text-[11px] font-medium">
              <span className="flex flex-col items-center justify-center bg-foreground/[0.04] text-muted-foreground" style={{ height: `${Math.max(14, m.cushion)}%` }}>Equity<span className="tabular-nums">{pct(m.cushion)}</span></span>
              <span className="flex flex-1 flex-col items-center justify-center bg-emerald-oak/80 text-white">1st lien<span className="tabular-nums">{pct(m.ltv)}</span></span>
            </div>
            <ul className="grid flex-1 content-center gap-2 text-sm">
              <li className="flex justify-between"><span className="text-muted-foreground">Underwritten value</span><span className="tabular-nums font-medium">{fmtFull(m.value)}</span></li>
              <li className="flex justify-between"><span className="text-muted-foreground">Our loan (1st lien)</span><span className="tabular-nums font-medium">{fmtFull(deal.loan_amount)}</span></li>
              <li className="flex justify-between"><span className="text-muted-foreground">Value can fall before loss</span><span className="tabular-nums font-semibold text-emerald-oak">{pct(m.cushion)}</span></li>
              {equity > 0 && <li className="flex justify-between"><span className="text-muted-foreground">Sponsor cash in</span><span className="tabular-nums font-medium">{fmtFull(equity)} <span className="text-xs text-muted-foreground">({pct((equity / stack) * 100)})</span></span></li>}
              <li className="flex justify-between"><span className="text-muted-foreground">Interest reserve</span><span className="tabular-nums font-medium">{m.reserveMonths ? `${fmtFull(m.reserve)} · ${m.reserveMonths} mo` : 'None'}</span></li>
            </ul>
          </div>
        </Section>
        <Section icon={TrendingUp} title="Stress test" desc="What the loan looks like if cap rates move">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-muted-foreground"><th className="pb-2 font-medium">Cap rate</th><th className="pb-2 text-right font-medium">Value</th><th className="pb-2 text-right font-medium">LTV</th><th className="pb-2 text-right font-medium">Cushion</th></tr></thead>
            <tbody className="divide-y">
              {land ? (
                [-20, -10, 0].map((d) => { const v = m.value * (1 + d / 100); const l = (deal.loan_amount / v) * 100; return <tr key={d} className={cn(d === 0 && 'font-semibold')}><td className="py-2">{d === 0 ? 'As underwritten' : `Value ${d}%`}</td><td className="py-2 text-right tabular-nums">{fmtUsd(v)}</td><td className="py-2 text-right tabular-nums">{pct(l, 1)}</td><td className={cn('py-2 text-right tabular-nums', l > 85 ? 'text-[#c23b22]' : 'text-emerald-oak')}>{pct(100 - l, 1)}</td></tr> })
              ) : m.sensitivity.map((row, i) => {
                const v = m.uw.valueBasis === 'proforma' ? row.valueProforma : row.valueCurrent
                const l = v > 0 ? (deal.loan_amount / v) * 100 : 0
                return <tr key={row.cap} className={cn(i === 2 && 'bg-primary/[0.06] font-semibold')}><td className="py-2">{row.cap.toFixed(2)}%{i === 2 && <span className="ml-1.5 text-[10px] font-normal text-muted-foreground">base</span>}</td><td className="py-2 text-right tabular-nums">{fmtUsd(v)}</td><td className="py-2 text-right tabular-nums">{pct(l, 1)}</td><td className={cn('py-2 text-right tabular-nums', l > 85 ? 'text-[#c23b22] dark:text-[#ef7a5f]' : l > 75 ? 'text-primary' : 'text-emerald-oak')}>{pct(100 - l, 1)}</td></tr>
              })}
            </tbody>
          </table>
          <p className="mt-3 text-xs text-muted-foreground">Even at the widest cap rate the loan stays {(() => { const w = land ? m.value * 0.8 : (m.uw.valueBasis === 'proforma' ? m.sensitivity[4].valueProforma : m.sensitivity[4].valueCurrent); const l = (deal.loan_amount / w) * 100; return l < 100 ? `covered, at ${pct(l)} of value` : `exposed, at ${pct(l)} of value` })()}.</p>
        </Section>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Section icon={ShieldCheck} title="Why we like it">
          <ul className="grid gap-2">{m.strengths.map((t) => <li key={t} className="flex items-start gap-2 text-sm"><Check className="mt-0.5 size-4 shrink-0 text-emerald-oak" />{t}</li>)}{m.strengths.length === 0 && <li className="text-sm text-muted-foreground">Still building the file.</li>}</ul>
        </Section>
        <Section icon={AlertTriangle} title="What we're watching" desc="And how the structure handles it">
          <ul className="grid gap-3">
            {m.watch.map((w) => <li key={w.risk} className="text-sm"><p className="flex items-start gap-2 font-medium"><AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-primary" />{w.risk}</p><p className="ml-5.5 mt-0.5 text-muted-foreground">{w.mitigant}</p></li>)}
            {m.watch.length === 0 && <li className="text-sm text-muted-foreground">Nothing material flagged.</li>}
          </ul>
        </Section>
      </div>

      <Section icon={Handshake} title={partner ? 'Your participation' : 'Participation terms'} desc="Pari passu first-lien participation, serviced by 1Oak">
        <div className="grid gap-4 md:grid-cols-[1fr_1fr_1.2fr]">
          <ul className="grid content-start gap-2 text-sm">
            <li className="flex justify-between"><span className="text-muted-foreground">Note rate</span><span className="tabular-nums">{deal.rate}% · {deal.points} pts</span></li>
            <li className="flex justify-between"><span className="text-muted-foreground">Term</span><span className="tabular-nums">{deal.term_months} months, interest only</span></li>
            {partner && <li className="flex justify-between"><span className="text-muted-foreground">Your coupon</span><span className="font-semibold tabular-nums text-primary">{coupon!.toFixed(2)}%</span></li>}
            {partner && <li className="flex justify-between"><span className="text-muted-foreground">Processing fee</span><span className="tabular-nums">{partner.processing_fee_pct}% at funding</span></li>}
          </ul>
          {partner && ticket ? (
            <ul className="grid content-start gap-2 rounded-lg bg-muted/50 p-3 text-sm">
              <li className="text-xs font-medium text-muted-foreground">On a {fmtUsd(ticket)} allocation</li>
              <li className="flex justify-between"><span className="text-muted-foreground">Monthly income</span><span className="font-semibold tabular-nums">{fmtFull((ticket * coupon!) / 1200)}</span></li>
              <li className="flex justify-between"><span className="text-muted-foreground">Over the term</span><span className="tabular-nums">{fmtFull(((ticket * coupon!) / 1200) * deal.term_months)}</span></li>
              <li className="flex justify-between"><span className="text-muted-foreground">Less processing fee</span><span className="tabular-nums">-{fmtFull((ticket * partner.processing_fee_pct) / 100)}</span></li>
            </ul>
          ) : internal ? (
            <ul className="grid content-start gap-2 rounded-lg bg-muted/50 p-3 text-sm">
              <li className="flex justify-between"><span className="text-muted-foreground">Partners committed</span><span className="font-semibold tabular-nums">{fmtUsd(cap.committed)}</span></li>
              <li className="flex justify-between"><span className="text-muted-foreground">Indicated</span><span className="tabular-nums">{fmtUsd(cap.indicated)}</span></li>
              <li className="flex justify-between"><span className="text-muted-foreground">1Oak fund hold</span><span className="tabular-nums">{fmtUsd(cap.oakHold)}</span></li>
              <li className="flex justify-between"><span className="text-muted-foreground">Shared with</span><span className="tabular-nums">{deal.shared_with.length} partner{deal.shared_with.length === 1 ? '' : 's'}</span></li>
            </ul>
          ) : <div className="rounded-lg bg-muted/50 p-3 text-sm text-muted-foreground">Partners see their own coupon and income on an example allocation here.</div>}
          <div>
            <div className="flex justify-between text-xs text-muted-foreground"><span>{filled.toFixed(0)}% of the participation filled</span><span>{fmtUsd(Math.max(0, deal.loan_amount - cap.committed - cap.indicated))} open</span></div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary" style={{ width: `${filled}%` }} /></div>
            <p className="mt-3 text-xs text-muted-foreground">Figures come from 1Oak's underwriting model and are refreshed as diligence is completed. Example data for the demo; not an offer to sell a security.</p>
          </div>
        </div>
      </Section>
    </div>
  )
}

export function MemoModal({ deal, partner, onClose, onIndicate, preview }: { deal: Deal; partner?: Partner; onClose: () => void; onIndicate?: () => void; preview?: boolean }) {
  return (
    <Modal xl title={preview ? 'Partner deal memo (preview)' : 'Deal memo'} onClose={onClose}>
      {preview && <p className="mb-4 flex items-center gap-2 rounded-lg border border-primary/40 bg-primary/10 px-3 py-2 text-sm"><Info className="size-4 shrink-0 text-primary" />This is what partners see in their opportunity stream. It reads from this deal's Valuation & Underwriting tab, so changes there flow through.</p>}
      <MemoBody deal={deal} partner={partner} />
      {onIndicate && <div className="sticky bottom-0 -mx-5 -mb-5 mt-4 flex items-center justify-end gap-2 border-t bg-popover/95 px-5 py-3 backdrop-blur"><Btn onClick={onClose}>Close</Btn><Btn variant="primary" onClick={() => { onClose(); onIndicate() }}><Handshake />Indicate interest</Btn></div>}
    </Modal>
  )
}
