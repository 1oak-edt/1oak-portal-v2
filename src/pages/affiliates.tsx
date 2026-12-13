// Affiliates: the live portal's "Partners" tab, reinvented. CRE brokers, CLO brokers and contacts at lending
// institutions who refer deals to 1Oak, buy our paper, or take our loans out.
import { useMemo, useState, type FormEvent } from 'react'
import { Building, Eye, FileSignature, FolderOpen, Landmark, Mail, Phone, Plus, Star, Store } from 'lucide-react'
import { AFFILIATE_TYPES, TEAM_NAMES, fmtDate, fmtUsd, packageStats, timeAgo, type Affiliate, type AffiliateType } from '../data/model'
import { useStore } from '../store'
import { Avatar, Badge, Btn, Card, CardHead, Empty, Modal, PageHead, StatCard, inputCls, labelCls } from '../ui'
import { Facts } from '../shell'
import { cn } from '@/lib/utils'
import { packageStatus } from '../portals/affiliate'

const TYPE_META: Record<AffiliateType, { Icon: typeof Building; blurb: string }> = {
  'CRE Broker': { Icon: Store, blurb: 'Bring borrowers and deals; paid on funded loans' },
  'CLO Broker': { Icon: Building, blurb: 'Place seasoned 1Oak loans into CLO pools and loan sales' },
  'Lending Institution': { Icon: Landmark, blurb: 'Banks and credit unions: refer declines, take loans out at stabilization' },
}

function AffiliateForm({ a, onClose }: { a?: Affiliate; onClose: () => void }) {
  const s = useStore()
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const v = (k: string) => String(f.get(k) ?? '').trim()
    const patch = { type: v('type') as AffiliateType, company: v('company'), contact: v('contact'), title: v('title'), email: v('email'), phone: v('phone'), city: v('city'), state: v('state').toUpperCase(), agreement: v('agreement') as Affiliate['agreement'], fee: v('fee'), owner: v('owner'), notes: v('notes') }
    if (!patch.company) return
    if (a) s.updateAffiliate(a.id, patch)
    else s.addAffiliate({ ...patch, priority: false, since: new Date().toISOString().slice(0, 10), last_touch: null })
    onClose()
  }
  const inp = (name: string, label: string, def = '') => <div><label htmlFor={`af-${name}`} className={labelCls}>{label}</label><input id={`af-${name}`} name={name} defaultValue={def} className={inputCls} /></div>
  const sel = (name: string, label: string, opts: readonly string[], def?: string) => <div><label htmlFor={`af-${name}`} className={labelCls}>{label}</label><select id={`af-${name}`} name={name} defaultValue={def} className={inputCls}>{opts.map((o) => <option key={o}>{o}</option>)}</select></div>
  return (
    <Modal title={a ? `Edit ${a.company}` : 'New affiliate'} onClose={onClose} wide>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        {sel('type', 'Type', AFFILIATE_TYPES, a?.type)}{inp('company', 'Company', a?.company)}
        {inp('contact', 'Contact', a?.contact)}{inp('title', 'Title', a?.title)}
        {inp('email', 'Email', a?.email)}{inp('phone', 'Phone', a?.phone)}
        <div className="grid grid-cols-[1fr_72px] gap-3">{inp('city', 'City', a?.city)}{inp('state', 'State', a?.state)}</div>{sel('owner', 'Relationship owner', TEAM_NAMES, a?.owner ?? s.user)}
        {sel('agreement', 'Referral / fee agreement', ['Signed', 'Sent', 'None'], a?.agreement ?? 'None')}{inp('fee', 'Fee terms', a?.fee)}
        <div className="sm:col-span-2"><label htmlFor="af-notes" className={labelCls}>Notes</label><textarea id="af-notes" name="notes" rows={2} defaultValue={a?.notes} className={cn(inputCls, 'h-auto py-2')} /></div>
        <div className="flex justify-end gap-2 sm:col-span-2"><Btn onClick={onClose}>Cancel</Btn><Btn type="submit" variant="primary">{a ? 'Save' : 'Add affiliate'}</Btn></div>
      </form>
    </Modal>
  )
}

function AffiliateDetail({ a, onClose }: { a: Affiliate; onClose: () => void }) {
  const s = useStore()
  const [edit, setEdit] = useState(false)
  const deals = s.deals.filter((d) => d.affiliate_id === a.id)
  const leads = s.inbox.filter((i) => i.affiliate_id === a.id)
  const subs = s.submissions.filter((x) => x.affiliate_id === a.id)
  const { Icon } = TYPE_META[a.type]
  return (
    <Modal title={a.company} onClose={onClose} wide>
      <div className="flex flex-wrap items-center gap-3"><span className="flex size-10 items-center justify-center rounded-lg bg-primary/15 text-primary"><Icon className="size-5" /></span><div className="min-w-0 flex-1"><p className="font-medium">{a.contact} · <span className="text-muted-foreground">{a.title}</span></p><p className="text-xs text-muted-foreground">{a.type} · {a.city}, {a.state}</p></div><Btn size="sm" onClick={() => setEdit(true)}>Edit</Btn><Btn size="sm" variant="primary" onClick={() => { onClose(); s.startPreview({ kind: 'affiliate', id: a.id }) }}><Eye />View their portal</Btn></div>
      <div className="mt-5"><Facts rows={[['Email', <a href={`mailto:${a.email}`} className="text-primary hover:underline">{a.email}</a>], ['Phone', a.phone], ['Agreement', a.agreement], ['Fee terms', a.fee], ['Owner', a.owner], ['Since', fmtDate(a.since)]]} /></div>
      {a.notes && <p className="mt-4 rounded-lg border bg-muted/40 p-3 text-sm">{a.notes}</p>}
      <p className="mb-2 mt-5 flex items-center gap-2 text-sm font-medium"><FolderOpen className="size-4 text-primary" />Packages from their portal ({subs.length})</p>
      {subs.length ? <ul className="divide-y rounded-lg border">{subs.map((x) => { const st = packageStats(x); const ps = packageStatus(s, x); return <li key={x.id}><button onClick={() => { onClose(); s.setView('inbox') }} className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm hover:bg-accent"><span className="min-w-0 flex-1"><span className="block truncate font-medium">{x.property.address}, {x.property.city}</span><span className="text-xs text-muted-foreground">{x.ref} · {fmtUsd(x.request.loan_amount)} · {st.coreProvided}/{st.coreTotal} core docs · S&U {st.su.balanced ? 'balanced' : 'off'}</span></span><Badge tone={ps.closed ? 'red' : ps.step >= 2 ? 'green' : 'gold'}>{ps.label}</Badge></button></li> })}</ul> : <Empty>No packages submitted through the portal yet.</Empty>}
      <p className="mb-2 mt-5 text-sm font-medium">Deals referred ({deals.length})</p>
      {deals.length ? <ul className="divide-y rounded-lg border">{deals.map((d) => <li key={d.id}><button onClick={() => { onClose(); s.openDeal(d.id) }} className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm hover:bg-accent"><span className="min-w-0 flex-1"><span className="block truncate font-medium">{d.property}</span><span className="text-xs text-muted-foreground">{d.borrower}</span></span><span className="tabular-nums">{fmtUsd(d.loan_amount)}</span><Badge tone={d.stage === 'Financed' ? 'green' : d.stage === 'Lost' || d.stage === 'Disqualified' ? 'red' : 'outline'}>{d.stage}</Badge></button></li>)}</ul> : <Empty>No deals referred yet.</Empty>}
      {leads.length > 0 && <p className="mt-3 text-xs text-muted-foreground">{leads.length} more in the leads inbox.</p>}
      <div className="mt-5 flex justify-end gap-2"><Btn onClick={() => { s.updateAffiliate(a.id, { last_touch: new Date().toISOString() }); s.notify(`Touch logged with ${a.contact}`) }}>Log a touch</Btn></div>
      {edit && <AffiliateForm a={a} onClose={() => setEdit(false)} />}
    </Modal>
  )
}

export function AffiliatesPage() {
  const s = useStore()
  const [type, setType] = useState<'All' | AffiliateType>('All')
  const [open, setOpen] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const stats = useMemo(() => s.affiliates.map((a) => {
    const ds = s.deals.filter((d) => d.affiliate_id === a.id)
    return { a, count: ds.length, volume: ds.reduce((x, d) => x + d.loan_amount, 0), funded: ds.filter((d) => d.stage === 'Financed').reduce((x, d) => x + d.loan_amount, 0), live: ds.filter((d) => ['Intake', 'Qualified', 'Submitted', 'Escrow'].includes(d.stage)).length }
  }), [s.affiliates, s.deals])
  const rows = stats.filter((r) => type === 'All' || r.a.type === type).sort((x, y) => Number(y.a.priority) - Number(x.a.priority) || y.volume - x.volume)
  const opened = s.affiliates.find((a) => a.id === open)
  return (
    <div>
      <PageHead title="Affiliates" desc="CRE brokers, CLO brokers and lending institution contacts. Referrals land in the pipeline tagged to the affiliate."><Btn variant="primary" onClick={() => setAdding(true)}><Plus />New affiliate</Btn></PageHead>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {AFFILIATE_TYPES.map((t) => { const r = stats.filter((x) => x.a.type === t); return <StatCard key={t} label={`${t}s`} value={String(r.length)} foot={`${fmtUsd(r.reduce((a, x) => a + x.volume, 0))} referred`} sub={TYPE_META[t].blurb} /> })}
        <StatCard label="Funded from referrals" value={fmtUsd(stats.reduce((a, x) => a + x.funded, 0))} foot={`${stats.reduce((a, x) => a + x.live, 0)} live referred deals`} sub="Across every affiliate" />
      </div>
      <div role="tablist" className="mb-4 mt-5 flex gap-1 overflow-x-auto border-b">
        {(['All', ...AFFILIATE_TYPES] as const).map((t) => <button key={t} role="tab" aria-selected={type === t} onClick={() => setType(t)} className={cn('-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-sm', type === t ? 'border-primary font-medium text-primary' : 'border-transparent text-muted-foreground hover:text-foreground')}>{t === 'All' ? `All (${stats.length})` : `${t}s (${stats.filter((x) => x.a.type === t).length})`}</button>)}
      </div>
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-sm">
            <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="w-10" /><th className="px-3 py-2.5 font-medium">Affiliate</th><th className="px-3 py-2.5 font-medium">Type</th><th className="px-3 py-2.5 font-medium">Contact</th><th className="px-3 py-2.5 text-right font-medium">Packages</th><th className="px-3 py-2.5 text-right font-medium">Referred</th><th className="px-3 py-2.5 text-right font-medium">Funded</th><th className="px-3 py-2.5 font-medium">Agreement</th><th className="px-3 py-2.5 font-medium">Last touch</th><th className="px-3 py-2.5 font-medium">Owner</th></tr></thead>
            <tbody className="divide-y">
              {rows.map(({ a, count, volume, funded }) => {
                const { Icon } = TYPE_META[a.type]
                return (
                  <tr key={a.id} onClick={(e) => { if (!(e.target as HTMLElement).closest('button,a')) setOpen(a.id) }} className="cursor-pointer hover:bg-accent/50">
                    <td className="pl-4"><button onClick={() => s.updateAffiliate(a.id, { priority: !a.priority })} aria-label={a.priority ? 'Remove priority' : 'Mark priority'}><Star className={cn('size-4', a.priority ? 'fill-primary text-primary' : 'text-muted-foreground/50 hover:text-primary')} /></button></td>
                    <td className="px-3 py-3"><span className="font-medium">{a.company}</span><span className="block text-xs text-muted-foreground">{a.city}, {a.state}</span></td>
                    <td className="px-3 py-3"><Badge tone="muted"><Icon />{a.type}</Badge></td>
                    <td className="px-3 py-3 text-xs"><span className="block text-sm">{a.contact}</span><span className="flex gap-2 text-muted-foreground"><a href={`mailto:${a.email}`} className="hover:text-primary"><Mail className="size-3.5" /></a><a href={`tel:${a.phone}`} className="hover:text-primary"><Phone className="size-3.5" /></a>{a.title}</span></td>
                    <td className="px-3 py-3 text-right tabular-nums">{s.submissions.filter((x) => x.affiliate_id === a.id).length || <span className="text-muted-foreground">0</span>}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{fmtUsd(volume)}<span className="block text-xs text-muted-foreground">{count} deal{count === 1 ? '' : 's'}</span></td>
                    <td className="px-3 py-3 text-right tabular-nums">{funded ? fmtUsd(funded) : <span className="text-muted-foreground">n/a</span>}</td>
                    <td className="px-3 py-3"><Badge tone={a.agreement === 'Signed' ? 'green' : a.agreement === 'Sent' ? 'gold' : 'outline'}><FileSignature />{a.agreement}</Badge></td>
                    <td className="px-3 py-3 text-xs text-muted-foreground">{a.last_touch ? timeAgo(a.last_touch) : 'Never'}</td>
                    <td className="px-3 py-3"><Avatar name={a.owner} /></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>
      <Card className="mt-4"><CardHead title="How affiliates connect" desc="Each affiliate has a portal: open one and choose View their portal, or sign in as an Affiliate. Packages they submit land in the Leads inbox with a pre data room and sources & uses, both of which carry into the deal on conversion." /><div className="p-2" /></Card>
      {opened && <AffiliateDetail a={opened} onClose={() => setOpen(null)} />}
      {adding && <AffiliateForm onClose={() => setAdding(false)} />}
    </div>
  )
}
