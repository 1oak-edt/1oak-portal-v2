// Partners: capital sources converted from Prospecting. What each has committed, to which deals, what 1Oak owes
// them and when, and the fees on their capital. Each partner also has a portal (see portals/partner.tsx).
import { useMemo, useState, type FormEvent } from 'react'
import { ArrowLeft, Banknote, CalendarClock, Eye, Handshake, Pencil, Plus, ShieldCheck, ShieldAlert, Target } from 'lucide-react'
import { ASSET_CLASSES, PARTNER_STATUSES, PARTNER_TYPES, TEAM_NAMES, fmtDate, fmtFull, fmtShort, fmtUsd, daysUntil, mask, type Partner, type ParticipationStatus } from '../data/model'
import { partnerTotals, useStore } from '../store'
import { Avatar, Badge, Btn, Card, CardHead, Empty, Modal, PageHead, StatCard, inputCls, labelCls } from '../ui'
import { Facts, num } from '../shell'
import { cn } from '@/lib/utils'
import { ScheduleCard } from './calendar'

const P_TONE: Record<ParticipationStatus, 'gold' | 'green' | 'muted' | 'outline' | 'default'> = { Indicated: 'gold', Committed: 'default', Funded: 'green', Repaid: 'muted', Declined: 'outline' }

export function PartnerForm({ partner, onClose }: { partner?: Partner; onClose: () => void }) {
  const s = useStore()
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const v = (k: string) => String(f.get(k) ?? '').trim()
    const patch = {
      name: v('name'), type: v('type'), status: v('status') as Partner['status'], contact: v('contact'), email: v('email'), phone: v('phone'), city: v('city'), state: v('state').toUpperCase(),
      commitment: num(v('commitment')), min_ticket: num(v('min')), max_ticket: num(v('max')), target_yield: Number(v('yield')) || 10, lead: v('lead'),
      processing_fee_pct: Number(v('fee')) || 0, servicing_spread: Number(v('spread')) || 0, markets: v('markets').split(/[,\s]+/).filter(Boolean).map((x) => x.toUpperCase()),
      assets: ASSET_CLASSES.filter((a) => f.get(`asset-${a}`)), notes: v('notes'),
      payout: { method: v('method') as 'ACH' | 'Wire', bank: v('bank'), account: v('account') || partner?.payout.account || '', routing: v('routing') || partner?.payout.routing || '', verified: f.get('verified') === 'on' },
    }
    if (!patch.name) return
    if (partner) s.updatePartner(partner.id, patch)
    else s.openPartner(s.addPartner({ ...patch, since: new Date().toISOString().slice(0, 10), prospect_id: null }))
    s.notify(partner ? 'Partner saved' : 'Partner added')
    onClose()
  }
  const p = partner
  const inp = (name: string, label: string, def = '', ph = '') => <div><label htmlFor={`pf-${name}`} className={labelCls}>{label}</label><input id={`pf-${name}`} name={name} defaultValue={def} placeholder={ph} className={inputCls} /></div>
  const sel = (name: string, label: string, opts: readonly string[], def?: string) => <div><label htmlFor={`pf-${name}`} className={labelCls}>{label}</label><select id={`pf-${name}`} name={name} defaultValue={def} className={inputCls}>{opts.map((o) => <option key={o}>{o}</option>)}</select></div>
  return (
    <Modal title={p ? `Edit ${p.name}` : 'New partner'} onClose={onClose} wide>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        {inp('name', 'Partner name', p?.name)}{sel('type', 'Type', PARTNER_TYPES, p?.type)}
        {inp('contact', 'Primary contact', p?.contact)}{sel('status', 'Status', PARTNER_STATUSES, p?.status ?? 'Onboarding')}
        {inp('email', 'Email', p?.email)}{inp('phone', 'Phone', p?.phone)}
        <div className="grid grid-cols-[1fr_72px] gap-3">{inp('city', 'City', p?.city)}{inp('state', 'State', p?.state)}</div>{sel('lead', 'Relationship lead', TEAM_NAMES, p?.lead ?? s.user)}
        <p className="mt-2 text-sm font-medium sm:col-span-2">Capital and appetite</p>
        {inp('commitment', 'Total commitment', p ? String(p.commitment) : '', '$')}{inp('yield', 'Target yield %', p ? String(p.target_yield) : '10')}
        {inp('min', 'Min ticket', p ? String(p.min_ticket) : '', '$')}{inp('max', 'Max ticket', p ? String(p.max_ticket) : '', '$')}
        <div className="sm:col-span-2">{inp('markets', 'Markets (states)', p?.markets.join(', '), 'AZ, TX, CO')}</div>
        <fieldset className="sm:col-span-2"><legend className={labelCls}>Asset classes</legend><div className="flex flex-wrap gap-2">{ASSET_CLASSES.map((a) => <label key={a} className="flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs"><input type="checkbox" name={`asset-${a}`} defaultChecked={p?.assets.includes(a)} className="accent-[var(--primary)]" />{a}</label>)}</div></fieldset>
        <p className="mt-2 text-sm font-medium sm:col-span-2">Fees and payouts</p>
        {inp('fee', 'Processing fee % (on each funding)', p ? String(p.processing_fee_pct) : '0.5')}{inp('spread', 'Servicing spread % (per year)', p ? String(p.servicing_spread) : '1.5')}
        {sel('method', 'Payout method', ['Wire', 'ACH'], p?.payout.method)}{inp('bank', 'Bank', p?.payout.bank)}
        {inp('account', 'Account number', '', p?.payout.account ? `On file ${mask(p.payout.account)}` : '')}{inp('routing', 'Routing number', '', p?.payout.routing ? 'On file' : '')}
        <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="verified" defaultChecked={p?.payout.verified} className="size-4 accent-[var(--primary)]" />Payout instructions verified by phone call-back</label>
        <div className="sm:col-span-2"><label htmlFor="pf-notes" className={labelCls}>Notes</label><textarea id="pf-notes" name="notes" rows={2} defaultValue={p?.notes} className={cn(inputCls, 'h-auto py-2')} /></div>
        <div className="flex justify-end gap-2 sm:col-span-2"><Btn onClick={onClose}>Cancel</Btn><Btn type="submit" variant="primary">{p ? 'Save partner' : 'Add partner'}</Btn></div>
      </form>
    </Modal>
  )
}

function PartnerProfile({ id }: { id: string }) {
  const s = useStore()
  const p = s.partners.find((x) => x.id === id)
  const [edit, setEdit] = useState(false)
  if (!p) return null
  const t = partnerTotals(s, p.id)
  const deployedPct = p.commitment ? ((t.funded + t.committed) / p.commitment) * 100 : 0
  const upcoming = t.ledger.filter((e) => e.kind === 'Interest distribution' && e.status !== 'Paid').sort((a, b) => a.date.localeCompare(b.date))
  const byDate = [...upcoming.reduce((m, e) => m.set(e.date, [...(m.get(e.date) ?? []), e]), new Map<string, typeof upcoming>())].slice(0, 4)
  const stream = s.deals.filter((d) => d.shared_with.includes(p.id) && !['Disqualified', 'Lost', 'Financed'].includes(d.stage))
  return (
    <div>
      <button onClick={s.closePartner} className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" />All partners</button>
      <div className="mb-5 flex flex-wrap items-start gap-4">
        <Avatar name={p.name} className="size-12 text-sm" />
        <div className="min-w-0 flex-1">
          <h1 className="flex flex-wrap items-center gap-2 text-2xl font-semibold tracking-tight">{p.name}<Badge tone={p.status === 'Active' ? 'green' : p.status === 'Onboarding' ? 'gold' : 'muted'}>{p.status}</Badge></h1>
          <p className="mt-1 text-sm text-muted-foreground">{p.type} · {p.contact} · {p.email} · {p.phone} · lead {p.lead} · partner since {fmtDate(p.since)}</p>
        </div>
        <Btn onClick={() => setEdit(true)}><Pencil />Edit</Btn>
        <Btn variant="primary" onClick={() => s.startPreview({ kind: 'partner', id: p.id })}><Eye />View their portal</Btn>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Capital committed to 1Oak" value={fmtUsd(p.commitment)} foot={`${deployedPct.toFixed(0)}% deployed or allocated`} sub={`${fmtUsd(t.available)} still available`} />
        <StatCard label="Funded in loans" value={fmtUsd(t.funded)} trend={t.wavg ? `${t.wavg.toFixed(2)}%` : undefined} foot={`${t.parts.filter((x) => x.status === 'Funded').length} live positions`} sub={`${fmtUsd(t.committed)} committed, ${fmtUsd(t.indicated)} indicated`} />
        <StatCard label="Next payment from 1Oak" value={t.nextDate ? fmtFull(t.nextAmount) : 'None'} foot={t.nextDate ? `Due ${fmtDate(t.nextDate)} (${daysUntil(t.nextDate) >= 0 ? `in ${daysUntil(t.nextDate)} days` : `${-daysUntil(t.nextDate)} days overdue`})` : 'No funded positions'} sub={`${fmtFull(Math.round(t.monthlyIncome))} per month in distributions`} up={!t.overdue} />
        <StatCard label="Fees on their capital" value={fmtFull(t.fees)} foot={`${p.processing_fee_pct}% processing per funding`} sub={`${p.servicing_spread}% servicing spread kept by 1Oak`} />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHead title="Positions" desc="Committed capital, by deal" />
          <div className="overflow-x-auto p-5 pt-3">
            <table className="w-full min-w-[640px] text-sm">
              <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="pb-2 font-medium">Deal</th><th className="pb-2 text-right font-medium">Amount</th><th className="pb-2 text-right font-medium">Coupon</th><th className="pb-2 text-right font-medium">Monthly</th><th className="pb-2 pl-3 font-medium">Status</th><th className="pb-2 text-right font-medium">Maturity</th></tr></thead>
              <tbody className="divide-y">
                {t.parts.map((x) => {
                  const d = s.deals.find((y) => y.id === x.deal_id)
                  const ln = s.loans.find((l) => l.deal_id === x.deal_id)
                  return (
                    <tr key={x.id}>
                      <td className="py-2.5"><button onClick={() => s.openDeal(x.deal_id, 'capital')} className="font-medium hover:text-primary">{d?.property}</button><span className="block text-xs text-muted-foreground">{ln?.loan_no ?? d?.stage} · {d?.borrower}</span></td>
                      <td className="py-2.5 text-right tabular-nums">{fmtFull(x.amount)}</td>
                      <td className="py-2.5 text-right tabular-nums">{x.partner_rate}%</td>
                      <td className="py-2.5 text-right tabular-nums text-muted-foreground">{x.status === 'Funded' ? fmtFull(Math.round((x.amount * x.partner_rate) / 1200)) : 'n/a'}</td>
                      <td className="py-2.5 pl-3"><Badge tone={P_TONE[x.status]}>{x.status}</Badge></td>
                      <td className="py-2.5 text-right text-xs text-muted-foreground">{ln ? fmtDate(ln.maturity) : 'n/a'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {t.parts.length === 0 && <Empty>No positions yet. Share deals into their opportunity stream from a deal's Capital Stack tab.</Empty>}
          </div>
        </Card>
        <div className="grid content-start gap-4">
          <ScheduleCard refTo={{ partner_id: p.id }} label={p.name} defaultPeople={[p.lead]} quick={[{ text: 'Follow-up call', draft: { kind: 'Follow-up', title: `Follow up: ${p.name}`, time: '10:00', mins: 30 } }, { text: 'Meeting', draft: { kind: 'Meeting', title: `Meeting: ${p.name}`, time: '11:00', mins: 60 } }, { text: 'Deadline', draft: { kind: 'Deadline', title: `${p.name}: ` } }]} />
          <Card>
            <CardHead title={<span className="flex items-center gap-2"><CalendarClock className="size-4 text-primary" />Payments due from 1Oak</span>} desc="Distributions go out on the 10th" />
            <ul className="grid gap-2 p-5 pt-3">
              {byDate.map(([date, es]) => (
                <li key={date} className="flex items-center gap-3 rounded-lg border px-3 py-2.5">
                  <span className="flex size-10 shrink-0 flex-col items-center justify-center rounded-md bg-primary/15 text-primary"><span className="text-[10px] font-semibold uppercase">{fmtShort(date).split(' ')[0]}</span><span className="text-sm font-bold leading-none">{date.slice(8)}</span></span>
                  <span className="min-w-0 flex-1 text-sm"><span className="block font-semibold tabular-nums">{fmtFull(es.reduce((a, e) => a + e.amount, 0))}</span><span className="block truncate text-xs text-muted-foreground">{es.length} position{es.length === 1 ? '' : 's'} · {p.payout.method}</span></span>
                  <Badge tone={es.some((e) => e.status === 'Due') ? 'red' : 'outline'}>{es.some((e) => e.status === 'Due') ? 'Due' : 'Scheduled'}</Badge>
                </li>
              ))}
              {byDate.length === 0 && <li className="text-sm text-muted-foreground">Nothing scheduled.</li>}
            </ul>
          </Card>
          <Card>
            <CardHead title={<span className="flex items-center gap-2"><Banknote className="size-4 text-primary" />Payout instructions</span>} action={p.payout.verified ? <Badge tone="green"><ShieldCheck />Verified</Badge> : <Badge tone="red"><ShieldAlert />Not verified</Badge>} />
            <div className="p-5"><Facts cols={2} rows={[['Method', p.payout.method], ['Bank', p.payout.bank || 'Not on file'], ['Account', p.payout.account ? mask(p.payout.account) : 'Not on file'], ['Routing', p.payout.routing || 'Not on file']]} /></div>
          </Card>
        </div>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHead title="Statement" desc="Fundings, fees and distributions: the same ledger the partner sees" />
          <div className="max-h-96 overflow-y-auto p-5 pt-3">
            <table className="w-full text-sm">
              <tbody className="divide-y">
                {t.ledger.slice(0, 40).map((e) => (
                  <tr key={e.id}>
                    <td className="py-2 text-xs text-muted-foreground">{fmtDate(e.date)}</td>
                    <td className="py-2">{e.kind}<span className="block text-xs text-muted-foreground">{e.memo}</span></td>
                    <td className="py-2"><Badge tone={e.status === 'Paid' ? 'muted' : e.status === 'Due' ? 'red' : 'outline'}>{e.status}</Badge></td>
                    <td className={cn('py-2 text-right tabular-nums', e.amount > 0 ? 'text-emerald-700 dark:text-emerald-300' : '')}>{e.amount > 0 ? '+' : ''}{fmtFull(e.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {t.ledger.length === 0 && <Empty>No activity yet.</Empty>}
          </div>
        </Card>
        <div className="grid content-start gap-4">
          <Card>
            <CardHead title={<span className="flex items-center gap-2"><Handshake className="size-4 text-primary" />Their opportunity stream</span>} desc={`${stream.length} live deal${stream.length === 1 ? '' : 's'} shared`} />
            <ul className="grid gap-1 p-3">
              {stream.map((d) => { const ind = s.participations.find((x) => x.deal_id === d.id && x.partner_id === p.id); return <li key={d.id}><button onClick={() => s.openDeal(d.id, 'capital')} className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left hover:bg-accent"><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{d.property}</span><span className="text-xs text-muted-foreground">{fmtUsd(d.loan_amount)} · {d.stage}</span></span>{ind ? <Badge tone={P_TONE[ind.status]}>{ind.status} {fmtUsd(ind.amount)}</Badge> : <Badge tone="outline">No response</Badge>}</button></li> })}
              {stream.length === 0 && <li className="px-2 py-3 text-sm text-muted-foreground">Nothing shared right now.</li>}
            </ul>
          </Card>
          <Card>
            <CardHead title={<span className="flex items-center gap-2"><Target className="size-4 text-primary" />Investment criteria</span>} />
            <div className="p-5"><Facts cols={2} rows={[['Ticket size', `${fmtUsd(p.min_ticket)} to ${fmtUsd(p.max_ticket)}`], ['Target yield', `${p.target_yield}%`], ['Markets', p.markets.join(', ') || 'Any'], ['Assets', p.assets.join(', ') || 'Any']]} /><p className="mt-4 text-sm text-muted-foreground">{p.notes}</p></div>
          </Card>
        </div>
      </div>
      {edit && <PartnerForm partner={p} onClose={() => setEdit(false)} />}
    </div>
  )
}

export function PartnersPage() {
  const s = useStore()
  const [adding, setAdding] = useState(false)
  const rows = useMemo(() => s.partners.map((p) => ({ p, t: partnerTotals(s, p.id) })), [s])
  if (s.partnerId) return <PartnerProfile id={s.partnerId} />
  const totals = rows.reduce((a, { p, t }) => ({ commit: a.commit + p.commitment, funded: a.funded + t.funded, pending: a.pending + t.committed + t.indicated, monthly: a.monthly + t.monthlyIncome }), { commit: 0, funded: 0, pending: 0, monthly: 0 })
  const indications = s.participations.filter((x) => x.status === 'Indicated')
  return (
    <div>
      <PageHead title="Partners" desc="Private capital that participates in, or solely funds, loans outside the 1Oak preferred fund. Win a prospect in Prospecting to convert it here.">
        <Btn onClick={() => s.setView('prospecting')}><Target />Prospecting</Btn>
        <Btn variant="primary" onClick={() => setAdding(true)}><Plus />New partner</Btn>
      </PageHead>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total commitments" value={fmtUsd(totals.commit)} foot={`${s.partners.length} partners`} sub={`${s.partners.filter((p) => p.status === 'Onboarding').length} onboarding`} />
        <StatCard label="Funded in loans" value={fmtUsd(totals.funded)} trend={`${totals.commit ? ((totals.funded / totals.commit) * 100).toFixed(0) : 0}%`} foot="Partner capital at work" sub="Of total commitments" />
        <StatCard label="Committed and indicated" value={fmtUsd(totals.pending)} foot={`${indications.length} open indication${indications.length === 1 ? '' : 's'}`} sub="On deals in the pipeline" />
        <StatCard label="Monthly distributions" value={fmtUsd(totals.monthly)} foot="Paid by 1Oak on the 10th" sub="Across every funded position" />
      </div>
      {indications.length > 0 && (
        <Card className="mt-4 border-primary/40">
          <CardHead title="New indications from partner portals" desc="Confirm to move them into the capital stack as committed" />
          <ul className="divide-y p-2 pt-3">
            {indications.map((x) => { const p = s.partners.find((y) => y.id === x.partner_id); const d = s.deals.find((y) => y.id === x.deal_id); return (
              <li key={x.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5 text-sm">
                <Avatar name={p?.name ?? ''} /><span className="min-w-0 flex-1"><span className="font-medium">{p?.name}</span> indicated <span className="font-semibold text-primary">{fmtFull(x.amount)}</span> on <button onClick={() => s.openDeal(x.deal_id, 'capital')} className="font-medium hover:text-primary">{d?.property}</button>{x.note && <span className="block text-xs text-muted-foreground">"{x.note}"</span>}</span>
                <Btn size="sm" variant="primary" onClick={() => { s.setParticipation(x.id, { status: 'Committed' }); s.notify('Moved to committed') }}>Confirm commitment</Btn>
                <Btn size="sm" variant="ghost" onClick={() => s.setParticipation(x.id, { status: 'Declined' })}>Decline</Btn>
              </li>) })}
          </ul>
        </Card>
      )}
      <Card className="mt-4 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-sm">
            <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="px-5 py-2.5 font-medium">Partner</th><th className="px-3 py-2.5 text-right font-medium">Commitment</th><th className="px-3 py-2.5 font-medium">Deployed</th><th className="px-3 py-2.5 text-right font-medium">Pending</th><th className="px-3 py-2.5 font-medium">Next payment from 1Oak</th><th className="px-3 py-2.5 text-right font-medium">Fees</th><th className="px-3 py-2.5 font-medium">Lead</th></tr></thead>
            <tbody className="divide-y">
              {rows.map(({ p, t }) => (
                <tr key={p.id} onClick={() => s.openPartner(p.id)} className="cursor-pointer hover:bg-accent/50">
                  <td className="px-5 py-3"><span className="flex items-center gap-2 font-medium">{p.name}<Badge tone={p.status === 'Active' ? 'green' : p.status === 'Onboarding' ? 'gold' : 'muted'}>{p.status}</Badge></span><span className="text-xs text-muted-foreground">{p.type} · {p.contact}</span></td>
                  <td className="px-3 py-3 text-right font-semibold tabular-nums">{fmtUsd(p.commitment)}</td>
                  <td className="px-3 py-3"><span className="block tabular-nums">{fmtUsd(t.funded)}</span><span className="mt-1 block h-1.5 w-32 overflow-hidden rounded-full bg-muted"><span className="block h-full bg-emerald-oak" style={{ width: `${p.commitment ? Math.min(100, (t.funded / p.commitment) * 100) : 0}%` }} /></span></td>
                  <td className="px-3 py-3 text-right tabular-nums text-muted-foreground">{fmtUsd(t.committed + t.indicated)}</td>
                  <td className="px-3 py-3">{t.nextDate ? <><span className="font-medium tabular-nums">{fmtFull(t.nextAmount)}</span><span className="block text-xs text-muted-foreground">{fmtDate(t.nextDate)}{t.overdue ? ' · overdue' : ''}</span></> : <span className="text-muted-foreground">None</span>}</td>
                  <td className="px-3 py-3 text-right tabular-nums text-muted-foreground">{fmtFull(t.fees)}</td>
                  <td className="px-3 py-3"><Avatar name={p.lead} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      {adding && <PartnerForm onClose={() => setAdding(false)} />}
    </div>
  )
}
