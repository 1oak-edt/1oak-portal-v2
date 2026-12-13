// The affiliate portal: CRE brokers, CLO brokers and lending institutions submit deals to 1Oak as a full package
// (borrower, property, request, a dedicated Sources & Uses and a pre data room for a desktop underwriting), then follow
// each one through review, intake and funding. Every package lands in the team's Leads inbox, tagged to the affiliate.
import { useMemo, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, Building2, Check, CircleAlert, ClipboardList, FileText, FolderOpen, Handshake, Landmark, LayoutDashboard, Lock, Paperclip, Send, ShieldCheck, Upload, Users, X } from 'lucide-react'
import {
  ASSET_CLASSES, EXIT_STRATEGIES, LOAN_TYPES, MISSING_REASONS, SUBMISSION_DOCS, docComplete, fmtDate, fmtFull, fmtUsd, packageStats, suTotals,
  type Affiliate, type Submission, type SubmissionDoc, type SubmissionDocDef, type SubmissionFile, type SUItem,
} from '../data/model'
import { useStore, type Store } from '../store'
import { Badge, Btn, Card, CardHead, Empty, Modal, PageHead, StatCard, inputCls, labelCls } from '../ui'
import { num } from '../shell'
import { PortalFrame, type NavItem } from './portal'
import { SourcesUsesEditor, newSU } from '../pages/sourcesUses'
import { cn } from '@/lib/utils'

// ---------------------------------------------------------------- where a package stands
export const TRACK = ['Received', 'Under review', 'Intake', 'Underwriting', 'Credit', 'Escrow', 'Funded'] as const
export function packageStatus(s: Store, sub: Submission): { step: number; label: string; closed?: string } {
  const lead = s.inbox.find((i) => i.id === sub.inbox_id)
  if (!lead) return { step: 0, label: 'Received' }
  if (lead.status === 'Spam') return { step: 1, label: 'Declined', closed: 'Declined by 1Oak' }
  if (lead.status === 'New') return { step: 0, label: 'Received' }
  if (lead.status !== 'Converted' || !lead.deal_id) return { step: 1, label: 'Under review' }
  const d = s.deals.find((x) => x.id === lead.deal_id)
  if (!d) return { step: 2, label: 'Intake' }
  if (d.stage === 'Lost' || d.stage === 'Disqualified') return { step: 2, label: d.stage === 'Lost' ? 'Closed' : 'Declined', closed: d.stage === 'Lost' ? 'Did not close' : 'Declined by 1Oak' }
  const map: Record<string, number> = { Intake: 2, Qualified: 3, Submitted: 4, Escrow: 5, Financed: 6, 'NPL Eligibility': 6 }
  const step = map[d.stage] ?? 2
  return { step, label: TRACK[step] }
}

function Track({ sub, compact }: { sub: Submission; compact?: boolean }) {
  const s = useStore()
  const st = packageStatus(s, sub)
  return (
    <div>
      <ol className="flex items-center gap-1" aria-label={`Status: ${st.label}`}>
        {TRACK.map((t, i) => (
          <li key={t} className="flex flex-1 flex-col gap-1" title={t}>
            <span className={cn('h-1.5 rounded-full', st.closed ? (i <= st.step ? 'bg-foreground/25' : 'bg-foreground/[0.07]') : i < st.step ? 'bg-emerald-oak' : i === st.step ? 'bg-primary' : 'bg-foreground/[0.08]')} />
            {!compact && <span className={cn('truncate text-[10px]', i === st.step ? 'font-semibold text-foreground' : 'text-muted-foreground')}>{t}</span>}
          </li>
        ))}
      </ol>
      {st.closed && <p className="mt-1 text-xs text-muted-foreground">{st.closed}</p>}
    </div>
  )
}

const toFiles = (list: FileList | null): SubmissionFile[] => Array.from(list ?? []).map((f) => ({ name: f.name, size: f.size > 1e6 ? `${(f.size / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(f.size / 1e3))} KB`, at: new Date().toISOString() }))

// ---------------------------------------------------------------- one checklist item of the pre data room
function DocRow({ def, doc, onChange, showErrors, readOnly, onAddLater }: { def: SubmissionDocDef; doc: SubmissionDoc; onChange?: (d: SubmissionDoc) => void; showErrors?: boolean; readOnly?: boolean; onAddLater?: (files: SubmissionFile[]) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const has = doc.files.length > 0
  const ok = docComplete(doc)
  const add = (files: SubmissionFile[]) => { if (!files.length) return; if (onAddLater) onAddLater(files); else onChange?.({ ...doc, files: [...doc.files, ...files], missing_reason: null, missing_note: '' }) }
  const needsNote = doc.missing_reason === 'Other' && !doc.missing_note.trim()
  return (
    <li
      onDragOver={(e) => { if (readOnly && !onAddLater) return; e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { if (readOnly && !onAddLater) return; e.preventDefault(); setOver(false); add(toFiles(e.dataTransfer.files)) }}
      className={cn('rounded-lg border p-3 transition-colors', over && 'border-primary bg-primary/5', showErrors && !ok && 'border-[#d2452c]/60 bg-[#d2452c]/[0.04]')}
    >
      <div className="flex items-start gap-3">
        <span className={cn('mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full', has ? 'bg-emerald-oak text-white' : ok ? 'bg-primary/20 text-primary' : 'bg-foreground/[0.07] text-muted-foreground')}>{has ? <Check className="size-3.5" strokeWidth={3} /> : ok ? <CircleAlert className="size-3.5" /> : <FileText className="size-3.5" />}</span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium">{def.label}{def.core && <Badge tone="gold">Core for desktop UW</Badge>}{def.when && <span className="text-xs font-normal text-muted-foreground">{def.when}</span>}</p>
          <p className="text-xs text-muted-foreground">{def.hint}</p>
          {has && <ul className="mt-2 grid gap-1">{doc.files.map((f, i) => <li key={`${f.name}${i}`} className="flex items-center gap-2 text-xs"><Paperclip className="size-3 shrink-0 text-primary" /><span className="min-w-0 flex-1 truncate">{f.name}</span><span className="text-muted-foreground">{f.size}</span>{!readOnly && <button onClick={() => onChange?.({ ...doc, files: doc.files.filter((_, j) => j !== i) })} aria-label={`Remove ${f.name}`} className="text-muted-foreground hover:text-foreground"><X className="size-3.5" /></button>}</li>)}</ul>}
          {!has && (readOnly ? (
            doc.missing_reason ? <p className="mt-2 rounded-md bg-primary/10 px-2.5 py-1.5 text-xs"><span className="font-medium">Not provided:</span> {doc.missing_reason}{doc.missing_note && <span className="text-muted-foreground"> · {doc.missing_note}</span>}</p> : <p className="mt-2 text-xs text-muted-foreground">Not provided.</p>
          ) : (
            <div className="mt-2 grid gap-2 sm:grid-cols-[minmax(0,240px)_1fr]">
              <select value={doc.missing_reason ?? ''} onChange={(e) => onChange?.({ ...doc, missing_reason: e.target.value || null })} aria-label={`Why ${def.label} is not included`} className={cn(inputCls, 'h-8 text-[13px]', showErrors && !doc.missing_reason && 'border-[#d2452c]')}>
                <option value="">Why isn't this included?</option>
                {MISSING_REASONS.map((r) => <option key={r}>{r}</option>)}
              </select>
              <input value={doc.missing_note} onChange={(e) => onChange?.({ ...doc, missing_note: e.target.value })} placeholder={doc.missing_reason === 'Other' ? 'Explain (required)' : 'Add detail (optional)'} aria-label="Explanation" className={cn(inputCls, 'h-8 text-[13px]', showErrors && needsNote && 'border-[#d2452c]')} />
            </div>
          ))}
        </div>
        {(!readOnly || onAddLater) && (
          <>
            <input ref={input} type="file" multiple className="hidden" onChange={(e) => { add(toFiles(e.target.files)); e.target.value = '' }} aria-label={`Upload ${def.label}`} />
            <Btn size="sm" onClick={() => input.current?.click()}><Upload />{has ? 'Add' : 'Upload'}</Btn>
          </>
        )}
      </div>
    </li>
  )
}

// ---------------------------------------------------------------- the package, as the team or the affiliate reads it
function Block({ icon: Icon, title, children, action }: { icon: typeof Users; title: string; children: ReactNode; action?: ReactNode }) {
  return <section className="rounded-xl border bg-card"><header className="flex items-center gap-2 border-b px-4 py-3"><Icon className="size-4 text-primary" /><h3 className="text-sm font-semibold">{title}</h3><span className="ml-auto">{action}</span></header><div className="p-4">{children}</div></section>
}
function KV({ rows }: { rows: [string, ReactNode][] }) {
  return <dl className="grid gap-x-5 gap-y-3 sm:grid-cols-2">{rows.map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-[11px] text-muted-foreground">{k}</dt><dd className="mt-0.5 text-sm font-medium">{v || <span className="text-muted-foreground">—</span>}</dd></div>)}</dl>
}

export function PackageView({ sub, mode }: { sub: Submission; mode: 'team' | 'affiliate' }) {
  const s = useStore()
  const st = packageStats(sub)
  const aff = s.affiliates.find((a) => a.id === sub.affiliate_id)
  const value = sub.request.as_is_value || sub.request.purchase_price
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-gradient-to-br from-primary/[0.08] to-transparent p-4">
        <div className="min-w-0 flex-1">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-primary">Package {sub.ref}</p>
          <p className="mt-0.5 text-lg font-semibold tracking-tight">{sub.property.address}, {sub.property.city}, {sub.property.state}</p>
          <p className="text-sm text-muted-foreground">{fmtFull(sub.request.loan_amount)} {sub.request.loan_type.toLowerCase()} · {sub.property.asset_class} · from {sub.submitted_by}{mode === 'team' && aff ? ` at ${aff.company} (${aff.type})` : ''} · {fmtDate(sub.at)}</p>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center text-xs">
          <div className="rounded-lg bg-card px-3 py-2"><p className="text-muted-foreground">Core docs</p><p className="text-base font-semibold tabular-nums">{st.coreProvided}/{st.coreTotal}</p></div>
          <div className="rounded-lg bg-card px-3 py-2"><p className="text-muted-foreground">All docs</p><p className="text-base font-semibold tabular-nums">{st.provided}/{st.total}</p></div>
          <div className="rounded-lg bg-card px-3 py-2"><p className="text-muted-foreground">S&U</p><p className={cn('text-base font-semibold', st.su.balanced ? 'text-emerald-oak' : 'text-primary')}>{st.su.balanced ? 'Balanced' : 'Off'}</p></div>
        </div>
        <div className="w-full"><Track sub={sub} /></div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Block icon={Users} title="Borrower & sponsor">
          <KV rows={[['Borrowing entity', sub.borrower.entity], ['Sponsors / guarantors', sub.borrower.sponsors], ['Contact', sub.borrower.contact], ['Email / phone', <span className="font-normal">{sub.borrower.email}<span className="block">{sub.borrower.phone}</span></span>], ['Combined net worth', sub.borrower.net_worth ? fmtUsd(sub.borrower.net_worth) : ''], ['Liquidity', sub.borrower.liquidity ? fmtUsd(sub.borrower.liquidity) : ''], ['Credit', sub.borrower.credit], ['Experience', <span className="font-normal">{sub.borrower.experience}</span>]]} />
        </Block>
        <Block icon={Building2} title="Property & request">
          <KV rows={[['Asset class', sub.property.asset_class], ['Size', [sub.property.units ? `${sub.property.units} ${sub.property.asset_class === 'Multifamily' ? 'units' : 'units / suites'}` : '', sub.property.sf ? `${sub.property.sf.toLocaleString('en-US')} SF` : ''].filter(Boolean).join(' · ')], ['Year built', sub.property.year_built ?? ''], ['Occupancy', sub.property.occupancy != null ? `${sub.property.occupancy}%` : ''], ['In-place NOI', sub.property.noi ? fmtFull(sub.property.noi) : ''], ['Loan request', `${fmtFull(sub.request.loan_amount)} · ${sub.request.term_months} mo`], ['Purchase price', sub.request.purchase_price ? fmtFull(sub.request.purchase_price) : 'Refinance'], ['As-is / stabilized value', `${value ? fmtUsd(value) : '—'} / ${sub.request.stabilized_value ? fmtUsd(sub.request.stabilized_value) : '—'}`], ['Exit', sub.request.exit_strategy], ['Needs to close by', sub.request.close_by ? fmtDate(sub.request.close_by) : '']]} />
        </Block>
      </div>
      <Block icon={ClipboardList} title="The deal, in the broker's words"><p className="text-sm leading-relaxed">{sub.narrative || <span className="text-muted-foreground">No narrative.</span>}</p></Block>
      <Block icon={Landmark} title="Sources & uses"><SourcesUsesEditor rows={sub.sources_uses} readOnly value={value} /></Block>
      <Block icon={FolderOpen} title="Pre data room" action={<span className="text-xs text-muted-foreground">{mode === 'team' ? 'Files move into the deal\'s Data Room on conversion' : 'Drop files on any item to add them'}</span>}>
        <ul className="grid gap-2">
          {SUBMISSION_DOCS.map((def) => {
            const doc = sub.docs.find((d) => d.key === def.key) ?? { key: def.key, files: [], missing_reason: null, missing_note: '' }
            return <DocRow key={def.key} def={def} doc={doc} readOnly onAddLater={mode === 'affiliate' ? (files) => { s.addPackageFiles(sub.id, def.key, files); s.notify(`${files.length} file${files.length === 1 ? '' : 's'} sent to 1Oak`) } : undefined} />
          })}
        </ul>
      </Block>
    </div>
  )
}

// ---------------------------------------------------------------- submitting a deal: five steps
const STEPS = ['Borrower & property', 'Loan request', 'Sources & uses', 'Pre data room', 'Review & submit'] as const
type Draft = {
  borrower: Submission['borrower']; property: Submission['property']; request: Submission['request']; narrative: string; su: SUItem[]; docs: SubmissionDoc[]; attest: boolean
}
const blankDraft = (): Draft => ({
  borrower: { entity: '', sponsors: '', contact: '', email: '', phone: '', experience: '', net_worth: 0, liquidity: 0, credit: '' },
  property: { address: '', city: '', state: '', asset_class: 'Multifamily', units: 0, sf: 0, year_built: null, occupancy: null, noi: 0 },
  request: { loan_type: 'Bridge', loan_amount: 0, term_months: 18, close_by: '', purchase_price: 0, as_is_value: 0, stabilized_value: 0, exit_strategy: 'Refinance' },
  narrative: '', su: [newSU('source', '1Oak senior loan'), newSU('source', 'Sponsor cash equity'), newSU('use', 'Purchase price'), newSU('use', 'Closing costs')],
  docs: SUBMISSION_DOCS.map((d) => ({ key: d.key, files: [], missing_reason: null, missing_note: '' })), attest: false,
})

function Field({ label, children, className, hint }: { label: string; children: ReactNode; className?: string; hint?: string }) {
  return <div className={className}><label className={labelCls}>{label}</label>{children}{hint && <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>}</div>
}
const moneyIn = (v: number, set: (n: number) => void, label: string, invalid?: boolean) => (
  <div className="relative"><span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">$</span><input inputMode="numeric" aria-label={label} value={v ? Math.round(v).toLocaleString('en-US') : ''} onChange={(e) => set(num(e.target.value))} className={cn(inputCls, 'pl-6 tabular-nums', invalid && 'border-[#d2452c]')} /></div>
)

function SubmitWizard({ affiliate, onDone }: { affiliate: Affiliate; onDone: () => void }) {
  const s = useStore()
  const [step, setStep] = useState(0)
  const [d, setD] = useState<Draft>(blankDraft)
  const [tried, setTried] = useState<Record<number, boolean>>({})
  const [sent, setSent] = useState<string | null>(null)
  const B = (k: keyof Draft['borrower']) => (e: { target: { value: string } }) => setD({ ...d, borrower: { ...d.borrower, [k]: e.target.value } })
  const P = (k: keyof Draft['property']) => (e: { target: { value: string } }) => setD({ ...d, property: { ...d.property, [k]: e.target.value } })
  const setReq = (patch: Partial<Draft['request']>) => {
    const request = { ...d.request, ...patch }
    // The 1Oak loan line in sources always matches the request
    // The purchase price use follows the request too, until the broker types their own figure there
    const su = d.su.map((r) => (r.label === '1Oak senior loan' ? { ...r, amount: request.loan_amount } : r.label === 'Purchase price' && (r.amount === 0 || r.amount === d.request.purchase_price) ? { ...r, amount: request.purchase_price } : r))
    setD({ ...d, request, su })
  }

  const problems = useMemo(() => {
    const p: Record<number, string[]> = { 0: [], 1: [], 2: [], 3: [] }
    if (!d.borrower.entity.trim()) p[0].push('Borrowing entity')
    if (!d.borrower.sponsors.trim()) p[0].push('Sponsors / guarantors')
    if (!d.borrower.contact.trim()) p[0].push('Borrower contact')
    if (!d.property.address.trim()) p[0].push('Property address')
    if (!d.property.city.trim() || !d.property.state.trim()) p[0].push('City and state')
    if (!d.request.loan_amount) p[1].push('Loan amount')
    if (d.request.loan_type === 'Acquisition' && !d.request.purchase_price) p[1].push('Purchase price')
    if (!d.request.as_is_value && !d.request.purchase_price) p[1].push('As-is value or purchase price')
    if (!d.narrative.trim()) p[1].push('Deal narrative')
    const t = suTotals(d.su)
    if (!t.balanced) p[2].push(t.sources === 0 || t.uses === 0 ? 'Sources and uses' : 'Sources and uses must balance')
    const unexplained = d.docs.filter((x) => !docComplete(x))
    if (unexplained.length) p[3].push(`${unexplained.length} item${unexplained.length === 1 ? ' needs' : 's need'} a file or an explanation`)
    return p
  }, [d])

  const next = () => { if (step < 4 && problems[step]?.length) { setTried({ ...tried, [step]: true }); return } setStep(step + 1); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const submit = () => {
    const firstBad = [0, 1, 2, 3].find((i) => problems[i].length)
    if (firstBad != null) { setTried({ ...tried, [firstBad]: true }); setStep(firstBad); return }
    const ref = s.submitPackage({ affiliate_id: affiliate.id, submitted_by: affiliate.contact, borrower: d.borrower, property: { ...d.property, state: d.property.state.toUpperCase().slice(0, 2), year_built: d.property.year_built ? Number(d.property.year_built) : null, occupancy: d.property.occupancy != null && String(d.property.occupancy) !== '' ? Number(d.property.occupancy) : null, units: Number(d.property.units) || 0, sf: Number(d.property.sf) || 0 }, request: d.request, narrative: d.narrative, sources_uses: d.su, docs: d.docs })
    setSent(ref)
  }

  if (sent) {
    return (
      <Card className="mx-auto max-w-2xl p-8 text-center">
        <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-emerald-oak/15 text-emerald-oak"><Check className="size-6" /></span>
        <p className="mt-4 text-lg font-semibold">Package {sent} received</p>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">It's in front of the 1Oak team now. Your relationship lead reviews it within one business day. Follow its progress, or add documents to it, under My submissions.</p>
        <div className="mt-5 flex justify-center gap-2"><Btn onClick={() => { setSent(null); setD(blankDraft()); setStep(0); setTried({}) }}>Submit another deal</Btn><Btn variant="primary" onClick={onDone}>Go to My submissions</Btn></div>
      </Card>
    )
  }

  const t = suTotals(d.su)
  const stats = packageStats({ docs: d.docs, sources_uses: d.su } as Submission)
  const err = (step: number, field: string) => tried[step] && problems[step].includes(field)
  return (
    <div className="mx-auto max-w-5xl">
      <ol className="mb-5 grid grid-cols-5 gap-2">
        {STEPS.map((label, i) => {
          const done = i < step && !problems[i]?.length
          return (
            <li key={label}>
              <button onClick={() => i <= step || [...Array(i).keys()].every((j) => !problems[j]?.length) ? setStep(i) : null} className="w-full text-left">
                <span className={cn('block h-1.5 rounded-full', i === step ? 'bg-primary' : done ? 'bg-emerald-oak' : 'bg-foreground/[0.08]')} />
                <span className={cn('mt-1.5 flex items-center gap-1.5 text-xs', i === step ? 'font-semibold' : 'text-muted-foreground')}>{done ? <Check className="size-3 text-emerald-oak" /> : <span className="tabular-nums">{i + 1}.</span>}<span className="truncate">{label}</span></span>
              </button>
            </li>
          )
        })}
      </ol>

      <Card>
        {step === 0 && (
          <>
            <CardHead title="Borrower & property" desc="Who is borrowing, who stands behind the loan, and what secures it" />
            <div className="grid gap-4 p-5 sm:grid-cols-2">
              <Field label="Borrowing entity"><input value={d.borrower.entity} onChange={B('entity')} placeholder="e.g. Saguaro Flats Holdings LLC" className={cn(inputCls, err(0, 'Borrowing entity') && 'border-[#d2452c]')} /></Field>
              <Field label="Sponsors / guarantors" hint="Separate names with commas"><input value={d.borrower.sponsors} onChange={B('sponsors')} className={cn(inputCls, err(0, 'Sponsors / guarantors') && 'border-[#d2452c]')} /></Field>
              <Field label="Borrower contact"><input value={d.borrower.contact} onChange={B('contact')} className={cn(inputCls, err(0, 'Borrower contact') && 'border-[#d2452c]')} /></Field>
              <div className="grid grid-cols-2 gap-3"><Field label="Email"><input type="email" value={d.borrower.email} onChange={B('email')} className={inputCls} /></Field><Field label="Phone"><input value={d.borrower.phone} onChange={B('phone')} className={inputCls} /></Field></div>
              <Field label="Sponsor experience" className="sm:col-span-2"><input value={d.borrower.experience} onChange={B('experience')} placeholder="Years, units or SF owned, comparable projects completed" className={inputCls} /></Field>
              <div className="grid grid-cols-3 gap-3 sm:col-span-2">
                <Field label="Combined net worth">{moneyIn(d.borrower.net_worth, (n) => setD({ ...d, borrower: { ...d.borrower, net_worth: n } }), 'Combined net worth')}</Field>
                <Field label="Liquidity">{moneyIn(d.borrower.liquidity, (n) => setD({ ...d, borrower: { ...d.borrower, liquidity: n } }), 'Liquidity')}</Field>
                <Field label="Credit"><select value={d.borrower.credit} onChange={B('credit')} className={inputCls}><option value="">Select</option>{['740+', '720-739', '680-719', '640-679', 'Below 640'].map((c) => <option key={c}>{c}</option>)}</select></Field>
              </div>
              <div className="border-t pt-4 sm:col-span-2" />
              <Field label="Property address" className="sm:col-span-2"><input value={d.property.address} onChange={P('address')} placeholder="Street address" className={cn(inputCls, err(0, 'Property address') && 'border-[#d2452c]')} /></Field>
              <div className="grid grid-cols-[1fr_80px] gap-3"><Field label="City"><input value={d.property.city} onChange={P('city')} className={cn(inputCls, err(0, 'City and state') && !d.property.city && 'border-[#d2452c]')} /></Field><Field label="State"><input value={d.property.state} onChange={P('state')} maxLength={2} className={cn(inputCls, 'uppercase', err(0, 'City and state') && !d.property.state && 'border-[#d2452c]')} /></Field></div>
              <Field label="Asset class"><select value={d.property.asset_class} onChange={P('asset_class')} className={inputCls}>{ASSET_CLASSES.map((a) => <option key={a}>{a}</option>)}</select></Field>
              <div className="grid grid-cols-4 gap-3 sm:col-span-2">
                <Field label="Units / suites"><input inputMode="numeric" value={d.property.units || ''} onChange={(e) => setD({ ...d, property: { ...d.property, units: num(e.target.value) } })} className={inputCls} /></Field>
                <Field label="Building SF"><input inputMode="numeric" value={d.property.sf ? d.property.sf.toLocaleString('en-US') : ''} onChange={(e) => setD({ ...d, property: { ...d.property, sf: num(e.target.value) } })} className={inputCls} /></Field>
                <Field label="Year built"><input inputMode="numeric" maxLength={4} value={d.property.year_built ?? ''} onChange={(e) => setD({ ...d, property: { ...d.property, year_built: num(e.target.value) || null } })} className={inputCls} /></Field>
                <Field label="Occupancy %"><input inputMode="numeric" value={d.property.occupancy ?? ''} onChange={(e) => setD({ ...d, property: { ...d.property, occupancy: e.target.value === '' ? null : Math.min(100, num(e.target.value)) } })} className={inputCls} /></Field>
              </div>
              <Field label="In-place NOI (annual)" hint="From the T-12, if known">{moneyIn(d.property.noi, (n) => setD({ ...d, property: { ...d.property, noi: n } }), 'In-place NOI')}</Field>
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <CardHead title="Loan request" desc="What the borrower needs, by when, and how 1Oak gets repaid" />
            <div className="grid gap-4 p-5 sm:grid-cols-2">
              <Field label="Loan type"><select value={d.request.loan_type} onChange={(e) => setReq({ loan_type: e.target.value })} className={inputCls}>{LOAN_TYPES.map((l) => <option key={l}>{l}</option>)}</select></Field>
              <Field label="Loan amount requested">{moneyIn(d.request.loan_amount, (n) => setReq({ loan_amount: n }), 'Loan amount', err(1, 'Loan amount'))}</Field>
              <Field label="Term (months)"><select value={d.request.term_months} onChange={(e) => setReq({ term_months: Number(e.target.value) })} className={inputCls}>{[12, 18, 24, 36].map((m) => <option key={m} value={m}>{m} months</option>)}</select></Field>
              <Field label="Needs to close by"><input type="date" value={d.request.close_by} onChange={(e) => setReq({ close_by: e.target.value })} className={inputCls} /></Field>
              <Field label={d.request.loan_type === 'Acquisition' ? 'Purchase price' : 'Purchase price (if acquisition)'}>{moneyIn(d.request.purchase_price, (n) => setReq({ purchase_price: n }), 'Purchase price', err(1, 'Purchase price'))}</Field>
              <Field label="As-is value">{moneyIn(d.request.as_is_value, (n) => setReq({ as_is_value: n }), 'As-is value', err(1, 'As-is value or purchase price'))}</Field>
              <Field label="Stabilized / as-completed value">{moneyIn(d.request.stabilized_value, (n) => setReq({ stabilized_value: n }), 'Stabilized value')}</Field>
              <Field label="Exit strategy"><select value={d.request.exit_strategy} onChange={(e) => setReq({ exit_strategy: e.target.value })} className={inputCls}>{EXIT_STRATEGIES.map((x) => <option key={x}>{x}</option>)}</select></Field>
              <Field label="The deal, in your words" className="sm:col-span-2" hint="Business plan, why now, anything 1Oak should know before quoting"><textarea rows={4} value={d.narrative} onChange={(e) => setD({ ...d, narrative: e.target.value })} className={cn(inputCls, 'h-auto py-2', err(1, 'Deal narrative') && 'border-[#d2452c]')} /></Field>
              {(d.request.as_is_value || d.request.purchase_price) && d.request.loan_amount ? <p className="rounded-lg bg-muted/50 px-3 py-2 text-sm sm:col-span-2">Requested leverage: <span className="font-semibold">{((d.request.loan_amount / (d.request.as_is_value || d.request.purchase_price)) * 100).toFixed(1)}% LTV</span>{d.request.stabilized_value ? <> · <span className="font-semibold">{((d.request.loan_amount / d.request.stabilized_value) * 100).toFixed(1)}%</span> of stabilized value</> : null}. 1Oak generally lends up to 75% LTV and 85% LTC.</p> : null}
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <CardHead title="Sources & uses" desc="Every dollar into the deal, and every dollar out. It must balance, and it carries into the deal when 1Oak opens it." />
            <div className="p-5"><SourcesUsesEditor rows={d.su} onChange={(su) => setD({ ...d, su: su.map((r) => (r.label === '1Oak senior loan' ? { ...r, amount: d.request.loan_amount } : r)) })} lockLoan={d.request.loan_amount} value={d.request.as_is_value || d.request.purchase_price} /></div>
          </>
        )}

        {step === 3 && (
          <>
            <CardHead title="Pre data room" desc="What 1Oak needs for a desktop underwriting. Upload what you have. Nothing is required, but every empty item needs a reason." />
            <div className="p-5">
              <p className="mb-3 flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-xs text-muted-foreground"><Lock className="size-3.5 shrink-0 text-primary" />Files are shared only with the 1Oak team and move into the deal's Data Room when 1Oak opens the deal. Demo: file names are listed, files are not stored.</p>
              <ul className="grid gap-2">
                {SUBMISSION_DOCS.map((def) => {
                  const doc = d.docs.find((x) => x.key === def.key)!
                  return <DocRow key={def.key} def={def} doc={doc} showErrors={tried[3]} onChange={(nd) => setD({ ...d, docs: d.docs.map((x) => (x.key === def.key ? nd : x)) })} />
                })}
              </ul>
            </div>
          </>
        )}

        {step === 4 && (
          <>
            <CardHead title="Review & submit" desc="Check the package before it goes to 1Oak" />
            <div className="grid gap-4 p-5">
              <div className="grid gap-3 sm:grid-cols-4">
                <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Request</p><p className="text-lg font-semibold tabular-nums">{fmtUsd(d.request.loan_amount)}</p><p className="text-xs text-muted-foreground">{d.request.loan_type} · {d.request.term_months} mo</p></div>
                <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Sources & uses</p><p className={cn('text-lg font-semibold', t.balanced ? 'text-emerald-oak' : 'text-[#c23b22]')}>{t.balanced ? 'Balanced' : 'Not balanced'}</p><p className="text-xs text-muted-foreground">{fmtUsd(t.uses)} total project</p></div>
                <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Core documents</p><p className="text-lg font-semibold tabular-nums">{stats.coreProvided} of {stats.coreTotal}</p><p className="text-xs text-muted-foreground">Rent roll, T-12, tax bill, PFS, REO</p></div>
                <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Pre data room</p><p className="text-lg font-semibold tabular-nums">{stats.provided} of {stats.total}</p><p className="text-xs text-muted-foreground">{stats.explained} explained</p></div>
              </div>
              {[0, 1, 2, 3].some((i) => problems[i].length) && (
                <div className="rounded-lg border border-[#d2452c]/50 bg-[#d2452c]/[0.05] p-3 text-sm">
                  <p className="font-medium">A few things to finish first</p>
                  <ul className="mt-1 grid gap-0.5">{[0, 1, 2, 3].flatMap((i) => problems[i].map((p) => <li key={`${i}${p}`}><button onClick={() => { setTried({ ...tried, [i]: true }); setStep(i) }} className="text-left text-[#c23b22] hover:underline dark:text-[#ef7a5f]">{STEPS[i]}: {p}</button></li>))}</ul>
                </div>
              )}
              <dl className="grid gap-x-6 gap-y-2 rounded-lg border p-4 text-sm sm:grid-cols-2">
                <div><dt className="text-xs text-muted-foreground">Borrower</dt><dd className="font-medium">{d.borrower.entity || '—'} <span className="font-normal text-muted-foreground">· {d.borrower.sponsors}</span></dd></div>
                <div><dt className="text-xs text-muted-foreground">Property</dt><dd className="font-medium">{d.property.address || '—'}, {d.property.city} {d.property.state.toUpperCase()} <span className="font-normal text-muted-foreground">· {d.property.asset_class}</span></dd></div>
                <div className="sm:col-span-2"><dt className="text-xs text-muted-foreground">Narrative</dt><dd>{d.narrative || '—'}</dd></div>
              </dl>
              <label className="flex items-start gap-2.5 text-sm"><input type="checkbox" checked={d.attest} onChange={(e) => setD({ ...d, attest: e.target.checked })} className="mt-0.5 size-4 accent-[var(--primary)]" /><span>I confirm the borrower has authorized {affiliate.company} to share this information with 1Oak Capital, and that it is accurate to the best of my knowledge.</span></label>
            </div>
          </>
        )}

        <div className="flex items-center gap-2 border-t px-5 py-3">
          {step > 0 && <Btn onClick={() => setStep(step - 1)}><ArrowLeft />Back</Btn>}
          {tried[step] && problems[step]?.length > 0 && <p className="text-xs text-[#c23b22] dark:text-[#ef7a5f]">Still needed: {problems[step].join(', ')}</p>}
          <span className="ml-auto" />
          {step < 4 ? <Btn variant="primary" onClick={next}>Continue<ArrowRight /></Btn> : <Btn variant="primary" disabled={!d.attest} onClick={submit}><Send />Submit to 1Oak</Btn>}
        </div>
      </Card>
    </div>
  )
}

// ---------------------------------------------------------------- the portal
const CRITERIA: [string, string][] = [
  ['Loan size', '$1M to $25M'], ['Position', 'First lien only'], ['Leverage', 'Up to 75% LTV · 85% LTC'], ['Term', '12 to 36 months, interest only'],
  ['Loan types', 'Bridge, acquisition, construction, refinance'], ['Assets', 'Multifamily, industrial, retail, office, hospitality, self-storage, SFR, mixed-use, land'], ['Speed', 'Soft quote in 48 hours; close in 3 to 4 weeks'],
]

function SubmissionRow({ sub, onOpen, stacked }: { sub: Submission; onOpen: () => void; stacked?: boolean }) {
  const st = packageStats(sub)
  return (
    <li>
      <button onClick={onOpen} className={cn('grid w-full gap-3 rounded-lg px-3 py-3 text-left transition-colors hover:bg-accent', !stacked && 'lg:grid-cols-[1fr_200px_minmax(0,1.3fr)] lg:items-center')}>
        <span className="min-w-0"><span className="block truncate text-sm font-medium">{sub.property.address}, {sub.property.city}</span><span className="text-xs text-muted-foreground">{sub.ref} · {fmtUsd(sub.request.loan_amount)} {sub.request.loan_type.toLowerCase()} · {fmtDate(sub.at)}</span></span>
        <span className="flex flex-wrap gap-1"><Badge tone={st.coreProvided === st.coreTotal ? 'green' : 'outline'}>{st.coreProvided}/{st.coreTotal} core docs</Badge><Badge tone={st.su.balanced ? 'green' : 'gold'}>S&U {st.su.balanced ? 'balanced' : 'off'}</Badge></span>
        <Track sub={sub} />
      </button>
    </li>
  )
}

export function AffiliatePortal({ affiliateId, onSignOut }: { affiliateId: string; onSignOut: () => void }) {
  const s = useStore()
  const a = s.affiliates.find((x) => x.id === affiliateId)
  const [open, setOpen] = useState<string | null>(null)
  if (!a) return null
  const subs = s.submissions.filter((x) => x.affiliate_id === a.id)
  const statuses = subs.map((x) => packageStatus(s, x))
  const live = s.deals.filter((d) => d.affiliate_id === a.id && ['Intake', 'Qualified', 'Submitted', 'Escrow'].includes(d.stage))
  const funded = s.deals.filter((d) => d.affiliate_id === a.id && d.stage === 'Financed')
  const missing = subs.reduce((n, x) => n + x.docs.filter((d) => !d.files.length && d.missing_reason && d.missing_reason !== 'Not applicable to this deal').length, 0)
  const nav: NavItem[] = [
    { key: 'home', label: 'Dashboard', icon: LayoutDashboard },
    { key: 'submit', label: 'Submit a deal', icon: Send },
    { key: 'submissions', label: 'My submissions', icon: FolderOpen, badge: statuses.filter((x) => x.step <= 1 && !x.closed).length },
  ]
  const opened = subs.find((x) => x.id === open)
  return (
    <PortalFrame title={a.company} sub="Affiliate portal" person={a.contact} nav={nav} onSignOut={onSignOut} contactNote={`Your 1Oak relationship lead is ${a.owner}. Questions on a package? Reply to any 1Oak email, or call (602) 555-0100.`}>
      {s.portalView === 'home' && (
        <div>
          <PageHead title={`Welcome back, ${a.contact.split(' ')[0]}`} desc={`${a.type} portal. Send 1Oak a deal as a complete package and follow it from review to funding.`}><Btn variant="primary" onClick={() => s.setPortalView('submit')}><Send />Submit a deal</Btn></PageHead>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Packages submitted" value={String(subs.length)} foot={`${fmtUsd(subs.reduce((n, x) => n + x.request.loan_amount, 0))} requested`} sub="Through this portal" />
            <StatCard label="In review" value={String(statuses.filter((x) => x.step <= 1 && !x.closed).length)} foot="Received or under review" sub="1Oak replies within one business day" />
            <StatCard label="Live with 1Oak" value={String(live.length)} foot={live.length ? fmtUsd(live.reduce((n, d) => n + d.loan_amount, 0)) : 'None yet'} sub="Intake through escrow" />
            <StatCard label="Funded" value={fmtUsd(funded.reduce((n, d) => n + d.loan_amount, 0))} foot={`${funded.length} loan${funded.length === 1 ? '' : 's'} closed`} sub={a.agreement === 'Signed' ? `Fee: ${a.fee}` : 'Fee agreement pending'} />
          </div>
          {missing > 0 && <button onClick={() => s.setPortalView('submissions')} className="mt-4 flex w-full items-center gap-3 rounded-lg border border-primary/50 bg-primary/10 px-4 py-3 text-left text-sm"><CircleAlert className="size-4 shrink-0 text-primary" /><span className="flex-1"><span className="font-medium">{missing} document{missing === 1 ? '' : 's'} still outstanding</span> across your packages. Sending them speeds up the soft quote.</span><ArrowRight className="size-4 text-primary" /></button>}
          <div className="mt-6 grid gap-4 xl:grid-cols-[1.5fr_1fr]">
            <Card>
              <CardHead title="Recent submissions" action={<button onClick={() => s.setPortalView('submissions')} className="text-xs text-primary hover:underline">See all</button>} />
              <ul className="grid gap-0.5 p-2">{subs.slice(0, 4).map((x) => <SubmissionRow key={x.id} sub={x} stacked onOpen={() => { s.setPortalView('submissions'); setOpen(x.id) }} />)}{subs.length === 0 && <li className="p-3"><Empty>No submissions yet. Your first package takes about 10 minutes.</Empty></li>}</ul>
            </Card>
            <Card>
              <CardHead title={<span className="flex items-center gap-2"><Handshake className="size-4 text-primary" />What 1Oak lends on</span>} />
              <dl className="grid gap-2.5 p-5 pt-3 text-sm">{CRITERIA.map(([k, v]) => <div key={k} className="grid grid-cols-[96px_1fr] gap-3"><dt className="text-muted-foreground">{k}</dt><dd>{v}</dd></div>)}</dl>
              <p className="flex items-center gap-2 border-t px-5 py-3 text-xs text-muted-foreground"><ShieldCheck className="size-3.5 text-primary" />Fee agreement: {a.agreement}{a.fee ? ` · ${a.fee}` : ''}</p>
            </Card>
          </div>
        </div>
      )}
      {s.portalView === 'submit' && (
        <div>
          <PageHead title="Submit a deal" desc="Send 1Oak the package a lender needs for a desktop underwriting. It goes straight to the team's leads inbox." />
          <SubmitWizard affiliate={a} onDone={() => s.setPortalView('submissions')} />
        </div>
      )}
      {s.portalView === 'submissions' && (
        <div>
          <PageHead title="My submissions" desc="Every package you've sent, where it stands, and what's still outstanding."><Btn variant="primary" onClick={() => s.setPortalView('submit')}><Send />Submit a deal</Btn></PageHead>
          <Card><div className="hidden grid-cols-[1fr_200px_minmax(0,1.3fr)] gap-3 border-b px-5 py-2.5 text-xs text-muted-foreground lg:grid"><span>Deal</span><span>Package</span><span>Status</span></div><ul className="grid gap-0.5 p-2">{subs.map((x) => <SubmissionRow key={x.id} sub={x} onOpen={() => setOpen(x.id)} />)}{subs.length === 0 && <li className="p-3"><Empty>Nothing submitted yet.</Empty></li>}</ul></Card>
        </div>
      )}
      {opened && <Modal xl title={`Package ${opened.ref}`} onClose={() => setOpen(null)}><PackageView sub={opened} mode="affiliate" /></Modal>}
    </PortalFrame>
  )
}
