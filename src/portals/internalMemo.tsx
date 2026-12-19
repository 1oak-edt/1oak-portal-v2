// The internal Deal Memo / Summary: the partner deal memo, exactly as partners see it (same body, same ratings), with
// the full underwriting behind it for the team: sponsor and request, sources and uses, the rent roll, the operating
// statement, valuation, loan sizing and returns, the comps split by type, LOI terms and the deal's notes.
// Everything reads from the same underwriting as the Valuation & Underwriting tab, so the memo moves when it does.
import { useMemo, useRef, useState, type ReactNode } from 'react'
import { BookOpen, Building2, Calculator, ClipboardList, Eye, FileSignature, Landmark, LineChart, MessageSquare, Printer, Scale, Table2, Users } from 'lucide-react'
import { fmtDate, fmtFull, fmtUsd, type Deal } from '../data/model'
import { useStore } from '../store'
import { Btn } from '../ui'
import { cn } from '@/lib/utils'
import { MemoBody, MemoModal, Section, useDealMemo } from './memo'
import { extrasFor } from '../orig/bridge'
import { hasSoftQuote, termSheetNow, underwritingSavedNow } from '../orig/api'
import { EXPENSE_LINES, INCOME_LINES, BASIS_LABELS, rentMonthly, rowAnnualRent, rowTotalSf, type PnL, type PnLResult } from '../orig/utils/underwriting'
import { comparesPerUnit, inSegment, rentSegments, rentStats, saleSegments, saleStats, subjectSegment, usableSale } from '../orig/utils/compStats'

const m0 = (n: number | null | undefined) => (n == null || !Number.isFinite(n) ? '—' : fmtFull(n))
const m2 = (n: number | null | undefined) => (n == null || !Number.isFinite(n) ? '—' : `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`)
const p1 = (n: number | null | undefined, d = 1) => (n == null || !Number.isFinite(n) ? '—' : `${n.toFixed(d)}%`)
const x2 = (n: number | null | undefined) => (n == null || !Number.isFinite(n) ? '—' : `${n.toFixed(2)}x`)

const TH = 'px-2 py-2 text-right font-medium'
const TD = 'px-2 py-1.5 text-right tabular-nums'

function Table({ children, min = 560 }: { children: ReactNode; min?: number }) {
  return <div className="overflow-x-auto"><table className="w-full text-[13px]" style={{ minWidth: min }}>{children}</table></div>
}
function KV({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
      {rows.map(([k, v]) => <div key={k} className="flex justify-between gap-3 border-b border-dashed border-border/70 pb-1.5"><dt className="text-muted-foreground">{k}</dt><dd className="text-right font-medium tabular-nums">{v}</dd></div>)}
    </dl>
  )
}

// Opens the memo on its own in a new window, with the page's styles, and prints it (or saves it as a PDF).
function printMemo(el: HTMLElement, title: string) {
  const w = window.open('', '_blank', 'width=1100,height=900')
  if (!w) return
  const styles = [...document.querySelectorAll('style, link[rel="stylesheet"]')].map((n) => n.outerHTML).join('\n')
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${title.replace(/</g, '')}</title><base href="${location.href}">${styles}<style>@page{margin:14mm}body{background:#fff;padding:24px}.no-print{display:none!important}section,table,tr{break-inside:avoid}</style></head><body>${el.outerHTML}</body></html>`)
  w.document.close()
  w.onload = () => setTimeout(() => { w.focus(); w.print() }, 300)
}

export function InternalMemo({ deal }: { deal: Deal }) {
  const s = useStore()
  const m = useDealMemo(deal)
  const x = extrasFor(deal)
  const ref = useRef<HTMLDivElement>(null)
  const [preview, setPreview] = useState(false)
  const { uw, r } = m
  const saved = underwritingSavedNow(deal.id)
  const tsRaw = termSheetNow(deal.id)?.data
  const ts = tsRaw?.values ? { values: tsRaw.values, guarantors: tsRaw.guarantors ?? [], includeExtension: !!tsRaw.includeExtension, includeHoldback: !!tsRaw.includeHoldback } : null
  const comments = s.comments.filter((c) => c.deal_id === deal.id).sort((a, b) => a.at.localeCompare(b.at))
  const history = s.history.filter((h) => h.deal_id === deal.id).sort((a, b) => a.at.localeCompare(b.at))
  const land = m.dscr == null

  // ---- sources and uses: what the loan and the sponsor's equity pay for
  const price = deal.purchase_price ?? 0
  const uwUses = uw.uses.filter((u) => u.amount > 0)
  const useRows: [string, number][] = [
    ...(price > 0 ? [['Purchase price', price] as [string, number]] : []),
    ...uwUses.map((u) => [u.label, u.amount] as [string, number]),
    ...(r.origFee > 0 ? [[`Origination fee (${uw.originationPct}%)`, r.origFee] as [string, number]] : []),
    ...(r.interestReserve > 0 ? [[`Interest reserve (${uw.interestReserveMonths} mo)`, r.interestReserve] as [string, number]] : []),
  ]
  const usesTotal = useRows.reduce((a, [, v]) => a + v, 0)
  const equity = x.equity_contribution ?? 0
  const sourceRows: [string, number][] = [['1Oak first-lien loan (request)', deal.loan_amount], ...(equity > 0 ? [['Sponsor equity', equity] as [string, number]] : [])]
  const sourcesTotal = sourceRows.reduce((a, [, v]) => a + v, 0)
  const ltc = price > 0 ? (deal.loan_amount / (price + uwUses.filter((u) => /renov|capex|construct/i.test(u.label)).reduce((a, u) => a + u.amount, 0))) * 100 : null

  // ---- rent roll
  const mix = uw.mix
  const mixTotals = useMemo(() => ({
    units: mix.reduce((a, row) => a + row.units, 0),
    sf: mix.reduce((a, row) => a + rowTotalSf(row), 0),
    cur: mix.reduce((a, row) => a + rowAnnualRent(row, 'current'), 0),
    pro: mix.reduce((a, row) => a + rowAnnualRent(row, 'proforma'), 0),
  }), [mix])

  // ---- comps by type
  const saleSegs = saleSegments(uw.saleComps)
  const rentSegs = rentSegments(uw.rentComps)
  const allSale = saleStats(uw.saleComps)

  const pnlRow = (label: string, cur: number, pro: number, opts: { bold?: boolean; neg?: boolean; sub?: boolean } = {}) => (
    <tr key={label} className={cn('border-b border-border/60', opts.bold && 'bg-primary/[0.05] font-semibold')}>
      <td className={cn('py-1.5 pr-3', opts.sub && 'pl-3 text-muted-foreground')}>{label}</td>
      <td className={TD}>{opts.neg && cur ? `(${m0(cur)})` : m0(cur)}</td>
      <td className={cn(TD, 'text-muted-foreground')}>{r.current.egi > 0 ? p1((cur / r.current.egi) * 100) : '—'}</td>
      <td className={cn(TD, 'text-muted-foreground')}>{r.subjectUnits > 0 ? m0(cur / r.subjectUnits) : '—'}</td>
      <td className={TD}>{opts.neg && pro ? `(${m0(pro)})` : m0(pro)}</td>
      <td className={cn(TD, 'text-muted-foreground')}>{Math.abs(pro - cur) >= 1 ? <span className={pro > cur ? 'text-emerald-oak' : 'text-[#c23b22]'}>{pro > cur ? '+' : ''}{m0(pro - cur)}</span> : '—'}</td>
    </tr>
  )
  const pnlNum = (p: PnL, res: PnLResult, k: keyof PnL) => (k === 'grossRent' ? res.pgi - Number(p.reimbursements || 0) - Number(p.otherIncome || 0) : Number(p[k] || 0))

  return (
    <div className="mx-auto grid max-w-6xl gap-5">
      {/* toolbar */}
      <div className="no-print flex flex-wrap items-center gap-2 rounded-xl border bg-card px-4 py-3">
        <BookOpen className="size-4 text-primary" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">Internal deal memo</p>
          <p className="text-xs text-muted-foreground">The partner memo with the full underwriting behind it. Built from the Valuation & Underwriting tab{saved?.updated_by ? `, last saved by ${saved.updated_by}${saved.updated_at ? ` on ${fmtDate(saved.updated_at)}` : ''}` : ''}.</p>
        </div>
        <Btn size="sm" onClick={() => setPreview(true)}><Eye />Partner version</Btn>
        <Btn size="sm" onClick={() => s.setDealTab('underwriting')}><Calculator />Edit underwriting</Btn>
        <Btn size="sm" variant="primary" onClick={() => ref.current && printMemo(ref.current, `Deal memo - ${deal.property}`)}><Printer />Print / save PDF</Btn>
      </div>

      <div ref={ref} className="grid gap-5">
        {/* 1. exactly the partner memo */}
        <MemoBody deal={deal} internal />

        <div className="flex items-center gap-3 pt-2"><span className="h-px flex-1 bg-border" /><span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Full underwriting</span><span className="h-px flex-1 bg-border" /></div>

        {/* 2. the request and the sponsor */}
        <div className="grid gap-5 lg:grid-cols-2">
          <Section icon={Users} title="Borrower & request" desc="Who we are lending to, and what they asked for">
            <KV rows={[
              ['Borrower', deal.borrower],
              ['Contact', [deal.contact_name, deal.contact_phone].filter(Boolean).join(' · ') || '—'],
              ['Sponsors / guarantors', x.sponsor_names.length ? x.sponsor_names.join(', ') : '—'],
              ['Originator', deal.assigned_to || '—'],
              ['Source', deal.source || '—'],
              ['Loan type', deal.loan_type],
              ['Loan request', fmtFull(deal.loan_amount)],
              ['Purchase price / value', deal.purchase_price ? fmtFull(deal.purchase_price) : fmtFull(deal.value)],
              ['LTV on price', deal.purchase_price ? p1((deal.loan_amount / deal.purchase_price) * 100) : '—'],
              ['LTC (price + renovation)', p1(ltc)],
              ['Term requested', `${deal.term_months} months`],
              ['Exit', deal.exit_strategy || '—'],
            ]} />
          </Section>
          <Section icon={Scale} title="Sources & uses" desc="From the deal and its underwriting">
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Sources</p>
                <ul className="grid gap-1.5 text-sm">{sourceRows.map(([k, v]) => <li key={k} className="flex justify-between gap-2"><span>{k}</span><span className="tabular-nums">{fmtFull(v)}</span></li>)}</ul>
                <p className="mt-2 flex justify-between border-t pt-2 text-sm font-semibold"><span>Total</span><span className="tabular-nums">{fmtFull(sourcesTotal)}</span></p>
              </div>
              <div>
                <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Uses</p>
                <ul className="grid gap-1.5 text-sm">{useRows.map(([k, v]) => <li key={k} className="flex justify-between gap-2"><span>{k}</span><span className="tabular-nums">{fmtFull(v)}</span></li>)}{useRows.length === 0 && <li className="text-muted-foreground">No uses entered yet.</li>}</ul>
                <p className="mt-2 flex justify-between border-t pt-2 text-sm font-semibold"><span>Total</span><span className="tabular-nums">{fmtFull(usesTotal)}</span></p>
              </div>
            </div>
            {Math.abs(sourcesTotal - usesTotal) > 1 && usesTotal > 0 && (
              <p className={cn('mt-3 rounded-md px-3 py-2 text-xs', sourcesTotal < usesTotal ? 'bg-amber-400/10 text-amber-800 dark:text-amber-200' : 'bg-muted text-muted-foreground')}>
                {sourcesTotal < usesTotal ? `Uses exceed sources by ${fmtFull(usesTotal - sourcesTotal)}: the sponsor brings that at closing or the request grows.` : `Sources exceed uses by ${fmtFull(sourcesTotal - usesTotal)} (closing costs and reserves not yet itemized).`}
              </p>
            )}
            {x.use_of_proceeds.length > 0 && <p className="mt-3 text-xs text-muted-foreground">Borrower's stated use of proceeds: {x.use_of_proceeds.map((u) => `${u.category} ${fmtUsd(u.amount)}`).join(', ')}.</p>}
          </Section>
        </div>

        {/* 3. rent roll */}
        <Section icon={Table2} title="Rent roll & asset mix" desc={`${mixTotals.units} ${new Set(mix.map((row) => row.type)).size > 1 ? 'spaces' : 'units'} · ${Math.round(mixTotals.sf).toLocaleString('en-US')} SF · in-place rent ${m0(mixTotals.cur)} a year`}>
          <Table min={860}>
            <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-2 pr-3 font-medium">Space</th><th className="px-2 py-2 font-medium">Type</th><th className={TH}>Units</th><th className={TH}>SF</th><th className={TH}>In place / mo</th><th className={TH}>Pro forma / mo</th><th className={TH}>$/SF/yr</th><th className={TH}>Annual in place</th><th className={TH}>Annual pro forma</th></tr></thead>
            <tbody>
              {mix.map((row) => {
                const sf = rowTotalSf(row)
                const cur = rowAnnualRent(row, 'current')
                return (
                  <tr key={row.id} className="border-b border-border/60">
                    <td className="py-1.5 pr-3">{row.description || '—'}</td>
                    <td className="px-2 py-1.5 text-muted-foreground">{row.type}{row.subtype ? ` · ${row.subtype}` : ''}</td>
                    <td className={TD}>{row.units}</td>
                    <td className={TD}>{Math.round(sf).toLocaleString('en-US')}</td>
                    <td className={TD}>{row.vacant ? <span className="font-semibold uppercase text-amber-700 dark:text-amber-300">Vacant</span> : m2(row.currentRent)}</td>
                    <td className={TD}>{m2(row.proformaRent)}{!row.vacant && row.currentRent > 0 && row.proformaRent > row.currentRent && <span className="ml-1 text-[11px] text-emerald-oak">+{p1(((row.proformaRent - row.currentRent) / row.currentRent) * 100, 0)}</span>}</td>
                    <td className={TD}>{sf > 0 ? m2(cur / sf) : '—'}</td>
                    <td className={TD}>{m0(cur)}</td>
                    <td className={TD}>{m0(rowAnnualRent(row, 'proforma'))}</td>
                  </tr>
                )
              })}
              <tr className="bg-primary/[0.05] font-semibold"><td className="py-2 pr-3">Total</td><td /><td className={TD}>{mixTotals.units}</td><td className={TD}>{Math.round(mixTotals.sf).toLocaleString('en-US')}</td><td className={TD}>{m0(mixTotals.cur / 12)}</td><td className={TD}>{m0(mixTotals.pro / 12)}</td><td className={TD}>{mixTotals.sf > 0 ? m2(mixTotals.cur / mixTotals.sf) : '—'}</td><td className={TD}>{m0(mixTotals.cur)}</td><td className={TD}>{m0(mixTotals.pro)}</td></tr>
            </tbody>
          </Table>
        </Section>

        {/* 4. operating statement */}
        <Section icon={LineChart} title="Operating statement" desc={`In place against pro forma · expense ratio ${p1(r.current.expenseRatio * 100)} in place, ${p1(r.proforma.expenseRatio * 100)} pro forma`}>
          <Table min={700}>
            <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-2 pr-3 font-medium">Line</th><th className={TH}>In place</th><th className={TH}>% EGI</th><th className={TH}>Per {new Set(mix.map((row) => row.type)).size > 1 ? 'space' : 'unit'}</th><th className={TH}>Pro forma</th><th className={TH}>Change</th></tr></thead>
            <tbody>
              {INCOME_LINES.map((l) => pnlRow(l.label, pnlNum(uw.current, r.current, l.key), pnlNum(uw.proforma, r.proforma, l.key), { sub: true }))}
              {pnlRow('Potential gross income', r.current.pgi, r.proforma.pgi, { bold: true })}
              {pnlRow(`Vacancy (${uw.current.vacancyPct}% / ${uw.proforma.vacancyPct}%)`, r.current.vacancy, r.proforma.vacancy, { neg: true, sub: true })}
              {(r.current.otherLoss > 0 || r.proforma.otherLoss > 0) && pnlRow('Other lease losses', r.current.otherLoss, r.proforma.otherLoss, { neg: true, sub: true })}
              {pnlRow('Effective gross income', r.current.egi, r.proforma.egi, { bold: true })}
              {EXPENSE_LINES.filter((l) => Number(uw.current[l.key]) || Number(uw.proforma[l.key])).map((l) => pnlRow(l.label, Number(uw.current[l.key]), Number(uw.proforma[l.key]), { sub: true }))}
              {pnlRow(`Management fee (${uw.current.mgmtFeePct}% of EGI)`, r.current.mgmtFee, r.proforma.mgmtFee, { sub: true })}
              {(uw.current.reserves || uw.proforma.reserves) ? pnlRow('Replacement reserves', uw.current.reserves, uw.proforma.reserves, { sub: true }) : null}
              {pnlRow('Total operating expenses', r.current.totalOpex, r.proforma.totalOpex, { bold: true })}
              {pnlRow('Net operating income', r.current.noi, r.proforma.noi, { bold: true })}
            </tbody>
          </Table>
        </Section>

        {/* 5. valuation and 6. loan sizing */}
        <div className="grid gap-5 lg:grid-cols-2">
          <Section icon={Calculator} title="Valuation" desc={`Basis used: ${BASIS_LABELS[uw.valueBasis]}`}>
            <Table min={420}>
              <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-2 pr-3 font-medium">Approach</th><th className={TH}>Input</th><th className={TH}>Value</th><th className={TH}>$/SF</th></tr></thead>
              <tbody>
                {([
                  ['current', 'Direct cap, in-place NOI', `${m0(r.current.noi)} @ ${p1(uw.capRateCurrent, 2)}`, r.valueCurrent],
                  ['proforma', 'Direct cap, pro forma NOI', `${m0(r.proforma.noi)} @ ${p1(uw.capRateProforma, 2)}`, r.valueProforma],
                  ['salesComps', 'Sales comparison', `${saleStats(uw.saleComps).n} comps by type`, r.salesCompValue],
                  ['manual', 'Purchase price / manual', '', uw.manualValue],
                ] as const).map(([k, label, input, v]) => (
                  <tr key={k} className={cn('border-b border-border/60', uw.valueBasis === k && 'bg-primary/[0.07] font-semibold')}>
                    <td className="py-1.5 pr-3">{label}{uw.valueBasis === k && <span className="ml-1.5 rounded bg-primary px-1 py-px text-[10px] font-semibold text-primary-foreground">USED</span>}</td>
                    <td className={cn(TD, 'text-muted-foreground')}>{input}</td>
                    <td className={TD}>{m0(v)}</td>
                    <td className={TD}>{r.subjectSf > 0 && v > 0 ? m0(v / r.subjectSf) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <p className="mt-4 mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Cap rate sensitivity</p>
            <Table min={420}>
              <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-2 pr-3 font-medium">Cap</th><th className={TH}>Value in place</th><th className={TH}>Request LTV</th><th className={TH}>Value pro forma</th><th className={TH}>Request LTV</th></tr></thead>
              <tbody>
                {r.sensitivity.map((row, i) => (
                  <tr key={row.cap} className={cn('border-b border-border/60', i === 2 && 'font-semibold')}>
                    <td className="py-1.5 pr-3 tabular-nums">{row.cap.toFixed(2)}%</td>
                    <td className={TD}>{m0(row.valueCurrent)}</td>
                    <td className={TD}>{row.valueCurrent > 0 ? p1((deal.loan_amount / row.valueCurrent) * 100) : '—'}</td>
                    <td className={TD}>{m0(row.valueProforma)}</td>
                    <td className={TD}>{row.valueProforma > 0 ? p1((deal.loan_amount / row.valueProforma) * 100) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Section>
          <Section icon={Landmark} title="Loan sizing & returns" desc={`Sized at ${uw.ltv}% of the underwritten value`}>
            <KV rows={[
              ['Underwritten value', m0(r.value)],
              ['Sized loan', m0(r.loan)],
              ['Loan request', fmtFull(deal.loan_amount)],
              ['Request vs sized', <span className={deal.loan_amount > r.loan ? 'text-[#c23b22]' : 'text-emerald-oak'}>{deal.loan_amount > r.loan ? 'over by ' : 'under by '}{fmtFull(Math.abs(deal.loan_amount - r.loan))}</span>],
              ['Rate / day count', `${uw.rate}% · ${uw.dayCount}`],
              ['Term / amortization', `${uw.termMonths} mo · ${uw.interestOnly ? 'interest only' : `${uw.amortYears}-yr amortization`}`],
              ['Origination / exit fee', `${m0(r.origFee)} · ${m0(r.exitFee)}`],
              ['Interest reserve', r.interestReserve > 0 ? `${m0(r.interestReserve)} (${uw.interestReserveMonths} mo)` : 'None'],
              ['Year-one debt service', m0(r.firstYearDebtService)],
              ['DSCR in place / pro forma', land ? 'Land' : `${x2(r.dscrCurrent)} · ${x2(r.dscrProforma)}`],
              ['Debt yield in place / pro forma', land ? '—' : `${p1((r.debtYieldCurrent ?? 0) * 100)} · ${p1((r.debtYieldProforma ?? 0) * 100)}`],
              ['Loan per SF', m0(r.loanPsf)],
              ['Total interest over term', m0(r.totalInterest)],
              ['Lender profit', m0(r.totalProfit)],
              ['Yield (effective) / MOIC', `${p1((r.yieldEffective ?? 0) * 100, 2)} · ${x2(r.moic)}`],
              ['Stabilized LTV', p1(r.stabilizedLtv * 100)],
            ]} />
          </Section>
        </div>

        {/* 7. comps by type */}
        <Section icon={Building2} title="Comps by type" desc="Sale comps by asset type; rent comps by asset and unit type, against the subject's own rows">
          <div className="grid gap-5 xl:grid-cols-2">
            <Table min={460}>
              <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-2 pr-3 font-medium">Sale comps</th><th className={TH}>Used</th><th className={TH}>Avg $/SF</th><th className={TH}>Range</th><th className={TH}>Avg cap</th><th className={TH}>Avg $/unit</th></tr></thead>
              <tbody>
                {[...saleSegs, null].map((sg) => {
                  const st = sg ? saleStats(uw.saleComps.filter((c) => inSegment(c, sg))) : allSale
                  return (
                    <tr key={sg?.key ?? 'all'} className={cn('border-b border-border/60', !sg && 'bg-primary/[0.05] font-semibold')}>
                      <td className="py-1.5 pr-3">{sg ? sg.label : 'All sale comps'}</td>
                      <td className={TD}>{st.n} of {st.total}</td>
                      <td className={TD}>{m0(st.psfAvg)}</td>
                      <td className={cn(TD, 'text-muted-foreground')}>{st.psfMin != null ? `${m0(st.psfMin)} – ${m0(st.psfMax)}` : '—'}</td>
                      <td className={TD}>{p1(st.capAvg, 2)}</td>
                      <td className={TD}>{m0(st.perUnitAvg)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </Table>
            <Table min={520}>
              <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-2 pr-3 font-medium">Rent comps</th><th className={TH}>Used</th><th className={TH}>$/SF/yr</th><th className={TH}>Comp $/mo</th><th className={TH}>Subject in place</th><th className={TH}>Subject pro forma</th></tr></thead>
              <tbody>
                {rentSegs.map((sg) => {
                  const st = rentStats(uw.rentComps.filter((c) => inSegment(c, sg)))
                  const subj = subjectSegment(uw, undefined, sg)
                  const perUnit = comparesPerUnit(sg) && subj.units > 0
                  return (
                    <tr key={sg.key} className={cn('border-b border-border/60', !sg.subtype && 'bg-foreground/[0.03] font-medium')}>
                      <td className={cn('py-1.5 pr-3', sg.subtype && 'pl-3')}>{sg.subtype ?? sg.label}</td>
                      <td className={TD}>{st.n} of {st.total}</td>
                      <td className={TD}>{m2(st.psfAvg)}</td>
                      <td className={TD}>{m0(st.moAvg)}</td>
                      <td className={TD}>{perUnit ? `${m0(subj.unitRentCurrent)}/mo` : m2(subj.currentPsf)}</td>
                      <td className={TD}>{perUnit ? `${m0(subj.unitRentProforma)}/mo` : m2(subj.proformaPsf)}</td>
                    </tr>
                  )
                })}
                {rentSegs.length === 0 && <tr><td colSpan={6} className="py-4 text-center text-muted-foreground">No rent comps.</td></tr>}
              </tbody>
            </Table>
          </div>
          <p className="mt-5 mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Sale comp detail</p>
          <Table min={860}>
            <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-2 pr-3 font-medium">Address</th><th className="px-2 py-2 font-medium">Type</th><th className="px-2 py-2 font-medium">Sold</th><th className={TH}>Price</th><th className={TH}>SF</th><th className={TH}>$/SF</th><th className={TH}>Units</th><th className={TH}>$/unit</th><th className={TH}>Cap</th><th className={TH}>Built</th></tr></thead>
            <tbody>
              {uw.saleComps.map((c) => (
                <tr key={c.id} className={cn('border-b border-border/60', !usableSale(c) && 'text-muted-foreground line-through decoration-foreground/30')} title={c.note || undefined}>
                  <td className="max-w-[260px] truncate py-1.5 pr-3">{c.address}</td>
                  <td className="px-2 py-1.5">{c.type}</td>
                  <td className="px-2 py-1.5 tabular-nums">{c.saleDate ? fmtDate(c.saleDate) : c.status ?? '—'}</td>
                  <td className={TD}>{m0(c.price)}</td>
                  <td className={TD}>{c.sf ? c.sf.toLocaleString('en-US') : '—'}</td>
                  <td className={TD}>{c.sf ? m0(c.price / c.sf) : '—'}</td>
                  <td className={TD}>{c.units ?? '—'}</td>
                  <td className={TD}>{c.units ? m0(c.price / c.units) : '—'}</td>
                  <td className={TD}>{c.capRate ? p1(c.capRate, 2) : '—'}</td>
                  <td className={TD}>{c.yearBuilt ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          <p className="mt-5 mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Rent comp detail</p>
          <Table min={760}>
            <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-2 pr-3 font-medium">Address</th><th className="px-2 py-2 font-medium">Type</th><th className="px-2 py-2 font-medium">Status</th><th className={TH}>SF</th><th className={TH}>$/mo</th><th className={TH}>$/SF/yr</th><th className="px-2 py-2 font-medium">Lease</th></tr></thead>
            <tbody>
              {uw.rentComps.map((c) => (
                <tr key={c.id} className={cn('border-b border-border/60', !c.include && 'text-muted-foreground line-through decoration-foreground/30')}>
                  <td className="max-w-[260px] truncate py-1.5 pr-3">{c.address}</td>
                  <td className="px-2 py-1.5">{c.type}{c.subtype ? ` · ${c.subtype}` : ''}</td>
                  <td className="px-2 py-1.5">{c.status ?? '—'}</td>
                  <td className={TD}>{c.sf ? c.sf.toLocaleString('en-US') : '—'}</td>
                  <td className={TD}>{m0(rentMonthly(c))}</td>
                  <td className={TD}>{m2(c.rentPsf)}</td>
                  <td className="px-2 py-1.5 text-muted-foreground">{c.leaseType}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Section>

        {/* 8. LOI / term sheet, and 9. file progress */}
        <div className="grid gap-5 lg:grid-cols-2">
          <Section icon={FileSignature} title="LOI / term sheet" desc={ts ? 'Key terms as drafted on the Term Sheet tab' : 'No term sheet drafted yet'}>
            {ts ? (
              <KV rows={[
                ['Loan amount', fmtFull(Number(ts.values.loanAmount) || 0)],
                ['Rate', `${ts.values.ratePct}% · ${ts.values.dayCount}`],
                ['Term', `${ts.values.termMonths} months${ts.includeExtension ? ` + ${ts.values.extCount} × ${ts.values.extMonths}-mo extension (${ts.values.extFeePct}%)` : ''}`],
                ['Origination / exit', `${ts.values.originationPct}% · ${ts.values.exitPct}%`],
                ['Minimum interest', ts.values.minInterestMonths ? `${ts.values.minInterestMonths} months` : '—'],
                ['Holdback', ts.includeHoldback && ts.values.holdbackAmount ? fmtFull(Number(ts.values.holdbackAmount)) : 'None'],
                ['Max LTV', ts.values.maxLtvPct ? `${ts.values.maxLtvPct}%` : '—'],
                ['Guarantors', ts.guarantors.filter(Boolean).join(', ') || '—'],
                ['Use of proceeds', ts.values.useOfProceeds?.replace(/\n/g, ' ') || '—'],
                ['Signatory', ts.values.lenderSignatory || '—'],
              ]} />
            ) : <p className="text-sm text-muted-foreground">{hasSoftQuote(deal.id) ? 'A soft quote has been drafted; the term sheet comes next.' : 'Draft a soft quote or term sheet from their tabs and the terms show here.'}</p>}
          </Section>
          <Section icon={ClipboardList} title="File history" desc="Stage moves on this deal">
            <ol className="grid gap-2 text-sm">
              {history.map((h) => <li key={h.id} className="flex justify-between gap-3"><span>{h.from ? `${h.from} → ${h.to}` : `Created in ${h.to}`}</span><span className="tabular-nums text-muted-foreground">{fmtDate(h.at)}</span></li>)}
              {deal.lost_reason && <li className="text-xs text-muted-foreground">Reason: {deal.lost_reason}</li>}
            </ol>
          </Section>
        </div>

        {/* 10. notes */}
        <Section icon={MessageSquare} title="Underwriting notes & discussion" desc="P&L notes from the underwriting, then the deal's comments">
          <ul className="grid gap-3">
            {uw.pnlNotes.map((n) => <li key={n.id} className="rounded-lg border-l-2 border-primary bg-primary/[0.04] px-3 py-2 text-sm"><p className="text-xs text-muted-foreground"><span className="font-medium text-foreground">{n.author}</span> · underwriting note · {fmtDate(n.created_at)}</p><p className="mt-0.5 leading-relaxed">{n.body}</p></li>)}
            {comments.map((c) => <li key={c.id} className="rounded-lg bg-muted/50 px-3 py-2 text-sm"><p className="text-xs text-muted-foreground"><span className="font-medium text-foreground">{c.author}</span> · {fmtDate(c.at)}</p><p className="mt-0.5 leading-relaxed">{c.body}</p></li>)}
            {uw.pnlNotes.length === 0 && comments.length === 0 && <li className="text-sm text-muted-foreground">No notes yet.</li>}
          </ul>
        </Section>
        <p className="text-center text-[11px] text-muted-foreground">1Oak Capital · internal and confidential · generated {fmtDate(new Date().toISOString())}</p>
      </div>
      {preview && <MemoModal deal={deal} preview onClose={() => setPreview(false)} />}
    </div>
  )
}
