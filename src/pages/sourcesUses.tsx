// Sources & Uses: every dollar coming into a deal and every dollar going out. Affiliates build it when they submit a
// deal; it carries into the deal record when the lead becomes an Intake deal, where the team keeps it current.
import { useState } from 'react'
import { AlertTriangle, Check, Plus, Scale, X } from 'lucide-react'
import { SOURCE_LINES, USE_LINES, fmtFull, suTotals, type SUItem } from '../data/model'
import { Btn, Card, CardHead, inputCls } from '../ui'
import { num } from '../shell'
import { cn } from '@/lib/utils'

let n = 0
const rid = () => `su${Date.now().toString(36)}${++n}`
export const newSU = (side: SUItem['side'], label: string, amount = 0): SUItem => ({ id: rid(), side, label, amount, note: '' })
const money = (v: number) => (v ? Math.round(v).toLocaleString('en-US') : '')

function Side({ side, rows, all, onChange, readOnly, lockLoan }: { side: SUItem['side']; rows: SUItem[]; all: SUItem[]; onChange?: (rows: SUItem[]) => void; readOnly?: boolean; lockLoan?: number }) {
  const lines = side === 'source' ? SOURCE_LINES : USE_LINES
  const total = rows.reduce((a, r) => a + (r.amount || 0), 0)
  const patch = (id: string, p: Partial<SUItem>) => onChange?.(all.map((r) => (r.id === id ? { ...r, ...p } : r)))
  const used = new Set(rows.map((r) => r.label))
  const next = lines.find((l) => !used.has(l)) ?? lines[lines.length - 1]
  return (
    <div className="min-w-0">
      <div className="mb-2 flex items-baseline justify-between"><h4 className="text-sm font-semibold">{side === 'source' ? 'Sources' : 'Uses'}</h4><span className="text-xs text-muted-foreground">Where the money {side === 'source' ? 'comes from' : 'goes'}</span></div>
      <div className="overflow-hidden rounded-lg border">
        <table className="w-full text-sm">
          <thead><tr className="border-b bg-muted/40 text-left text-xs text-muted-foreground"><th className="px-3 py-2 font-medium">Line</th><th className="w-36 px-3 py-2 text-right font-medium">Amount</th><th className="w-14 px-2 py-2 text-right font-medium">%</th>{!readOnly && <th className="w-8" />}</tr></thead>
          <tbody className="divide-y">
            {rows.map((r) => {
              const locked = lockLoan != null && r.label === '1Oak senior loan'
              return (
                <tr key={r.id} className="align-top">
                  <td className="px-3 py-2">
                    {readOnly ? <span className="font-medium">{r.label}</span> : (
                      <select value={r.label} disabled={locked} onChange={(e) => patch(r.id, { label: e.target.value })} aria-label={`${side} line`} className={cn(inputCls, 'h-8 text-[13px]')}>{lines.map((l) => <option key={l}>{l}</option>)}</select>
                    )}
                    {readOnly ? (r.note && <span className="block text-xs text-muted-foreground">{r.note}</span>) : <input value={r.note} onChange={(e) => patch(r.id, { note: e.target.value })} placeholder="Note (optional)" aria-label="Note" className="mt-1 w-full bg-transparent text-xs text-muted-foreground outline-none placeholder:text-muted-foreground/50" />}
                  </td>
                  <td className="px-3 py-2 text-right">
                    {readOnly || locked ? <span className="tabular-nums font-medium">{fmtFull(r.amount)}</span> : (
                      <div className="relative"><span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">$</span><input inputMode="numeric" value={money(r.amount)} onChange={(e) => patch(r.id, { amount: num(e.target.value) })} aria-label={`${r.label} amount`} className={cn(inputCls, 'h-8 pl-5 text-right tabular-nums text-[13px]')} /></div>
                    )}
                    {locked && <span className="block text-[10px] text-muted-foreground">From the loan request</span>}
                  </td>
                  <td className="px-2 py-2 text-right text-xs tabular-nums text-muted-foreground">{total ? `${((r.amount / total) * 100).toFixed(0)}%` : '—'}</td>
                  {!readOnly && <td className="py-2 pr-1">{!locked && <Btn variant="ghost" size="icon" aria-label={`Remove ${r.label}`} onClick={() => onChange?.(all.filter((x) => x.id !== r.id))}><X /></Btn>}</td>}
                </tr>
              )
            })}
            {rows.length === 0 && <tr><td colSpan={4} className="px-3 py-4 text-center text-xs text-muted-foreground">No {side === 'source' ? 'sources' : 'uses'} yet.</td></tr>}
          </tbody>
          <tfoot><tr className="border-t bg-muted/40"><td className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Total {side === 'source' ? 'sources' : 'uses'}</td><td className="px-3 py-2 text-right font-semibold tabular-nums">{fmtFull(total)}</td><td colSpan={readOnly ? 1 : 2} /></tr></tfoot>
        </table>
      </div>
      {!readOnly && <Btn size="sm" variant="ghost" className="mt-1.5" onClick={() => onChange?.([...all, newSU(side, next)])}><Plus />Add {side === 'source' ? 'a source' : 'a use'}</Btn>}
    </div>
  )
}

export function SourcesUsesEditor({ rows, onChange, readOnly, lockLoan, value }: { rows: SUItem[]; onChange?: (rows: SUItem[]) => void; readOnly?: boolean; lockLoan?: number; value?: number }) {
  const t = suTotals(rows)
  const loan = rows.filter((r) => r.label === '1Oak senior loan').reduce((a, r) => a + r.amount, 0)
  const equity = rows.filter((r) => r.side === 'source' && /equity/i.test(r.label)).reduce((a, r) => a + r.amount, 0)
  return (
    <div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Side side="source" rows={rows.filter((r) => r.side === 'source')} all={rows} onChange={onChange} readOnly={readOnly} lockLoan={lockLoan} />
        <Side side="use" rows={rows.filter((r) => r.side === 'use')} all={rows} onChange={onChange} readOnly={readOnly} />
      </div>
      <div className={cn('mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border px-4 py-2.5 text-sm', t.balanced ? 'border-emerald-oak/40 bg-emerald-oak/10' : 'border-primary/50 bg-primary/10')}>
        <span className={cn('flex items-center gap-1.5 font-medium', t.balanced ? 'text-emerald-oak' : 'text-primary')}>{t.balanced ? <Check className="size-4" /> : <AlertTriangle className="size-4" />}{t.balanced ? 'Balanced' : t.sources === 0 && t.uses === 0 ? 'Add sources and uses' : `${t.gap > 0 ? 'Sources exceed uses' : 'Uses exceed sources'} by ${fmtFull(Math.abs(t.gap))}`}</span>
        <span className="flex items-center gap-1.5 text-muted-foreground"><Scale className="size-3.5" />Loan to cost <span className="font-semibold tabular-nums text-foreground">{t.uses ? `${((loan / t.uses) * 100).toFixed(1)}%` : '—'}</span></span>
        {value ? <span className="text-muted-foreground">Loan to value <span className="font-semibold tabular-nums text-foreground">{((loan / value) * 100).toFixed(1)}%</span></span> : null}
        <span className="text-muted-foreground">Cash equity <span className="font-semibold tabular-nums text-foreground">{t.sources ? `${((equity / t.sources) * 100).toFixed(1)}%` : '—'}</span></span>
      </div>
    </div>
  )
}

// On the deal record: the capital stack the deal came in with, kept current by the team
export function SourcesUsesCard({ rows, loanAmount, value, onSave, from }: { rows: SUItem[] | undefined; loanAmount: number; value: number; onSave: (rows: SUItem[]) => void; from?: string }) {
  const [edit, setEdit] = useState(false)
  const [draft, setDraft] = useState<SUItem[]>(rows ?? [])
  const start = () => { setDraft(rows?.length ? rows : [newSU('source', '1Oak senior loan', loanAmount), newSU('source', 'Sponsor cash equity'), newSU('use', 'Purchase price'), newSU('use', 'Closing costs')]); setEdit(true) }
  return (
    <Card>
      <CardHead title="Sources & uses" desc={from ? `Carried over from ${from}` : 'The full capital stack for this deal'} action={edit ? <span className="flex gap-2"><Btn size="sm" onClick={() => setEdit(false)}>Cancel</Btn><Btn size="sm" variant="primary" onClick={() => { onSave(draft); setEdit(false) }}>Save</Btn></span> : <Btn size="sm" onClick={start}>{rows?.length ? 'Edit' : 'Add sources & uses'}</Btn>} />
      <div className="p-6">
        {edit ? <SourcesUsesEditor rows={draft} onChange={setDraft} value={value} /> : rows?.length ? <SourcesUsesEditor rows={rows} readOnly value={value} /> : <p className="text-sm text-muted-foreground">No sources & uses yet. Deals submitted through an affiliate portal arrive with theirs.</p>}
      </div>
    </Card>
  )
}
