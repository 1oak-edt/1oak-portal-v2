// Overview: the deal pipeline. Same columns and flow as the live 1Oak portal (Intake to Financed, idle deals, NPL
// tracking), rebuilt with REcap+'s cards, board and dashboard pieces.
import { useMemo, useState } from 'react'
import { DndContext, DragOverlay, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { geoAlbersUsa, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import type { FeatureCollection, Geometry } from 'geojson'
import type { Topology } from 'topojson-specification'
import { CalendarPlus, Handshake, MoreVertical, Moon, Network, Search } from 'lucide-react'
import usTopo from '../data/us-states-10m.json'
import { ACTIVE_STAGES, ASSET_CLASSES, CLOSED_HEX, IDLE_STAGES, LOAN_TYPES, STAGE_HEX, TEAM_NAMES, fmtDate, fmtFull, fmtUsd, heatOf, ltv, timeAgo, type Deal, type Stage } from '../data/model'
import { dealCapital, useStore } from '../store'
import { Avatar, Badge, Card, CardHead, PageHead, StatCard, inputCls } from '../ui'
import { ReasonDialog } from '../shell'
import { DueChip, HEAT_STYLE, dueFor } from './calendar'
import { cn } from '@/lib/utils'

export function DealCardBody({ deal }: { deal: Deal }) {
  const s = useStore()
  const cap = dealCapital(s, deal.id)
  const aff = deal.affiliate_id ? s.affiliates.find((a) => a.id === deal.affiliate_id) : null
  const due = dueFor(s, { deal_id: deal.id })
  return (
    <>
      <p className="truncate pr-5 text-[13px] font-semibold">{deal.property}</p>
      <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{deal.borrower}</p>
      <p className="mt-1.5 flex items-baseline gap-2">
        <span className="text-lg font-semibold tabular-nums tracking-tight text-primary">{fmtUsd(deal.loan_amount)}</span>
        <span className="text-[11px] text-muted-foreground">{deal.value ? `${ltv(deal).toFixed(0)}% LTV` : 'loan'}</span>
      </p>
      <div className="mt-2 flex flex-wrap gap-1">
        <Badge tone="muted">{deal.asset_class}</Badge>
        <Badge tone="muted">{deal.loan_type}</Badge>
        {aff && <Badge tone="outline" className="max-w-full"><Network /><span className="truncate">{aff.company}</span></Badge>}
      </div>
      {due && <DueChip event={due} className="mt-2" />}
      {cap.committed + cap.indicated > 0 && (
        <div className="mt-2" title={`Partners: ${fmtUsd(cap.committed)} committed, ${fmtUsd(cap.indicated)} indicated`}>
          <div className="flex h-1.5 overflow-hidden rounded-full bg-foreground/[0.06]">
            <span className="bg-emerald-oak" style={{ width: `${(cap.committed / deal.loan_amount) * 100}%` }} />
            <span className="bg-primary" style={{ width: `${(cap.indicated / deal.loan_amount) * 100}%` }} />
          </div>
        </div>
      )}
      <div className="mt-2.5 flex items-center justify-between gap-2">
        <span className="truncate text-xs text-muted-foreground">{[deal.city, deal.state].filter(Boolean).join(', ') || 'No location'}</span>
        <span className="flex items-center gap-1.5">
          {deal.shared_with.length > 0 && <span className="flex items-center gap-0.5 rounded bg-primary/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-primary" title={`In ${deal.shared_with.length} partner stream${deal.shared_with.length === 1 ? '' : 's'}`}><Handshake className="size-3" />{deal.shared_with.length}</span>}
          <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground" title="Note rate">{deal.rate}%</span>
          <Avatar name={deal.assigned_to} className="size-6" />
        </span>
      </div>
      {deal.idle && <p className="mt-1.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">Idle{deal.idle_since ? ` since ${fmtDate(deal.idle_since)}` : ''}</p>}
    </>
  )
}

type MenuKind = 'Disqualified' | 'Lost'
function DealCard({ deal, onReason }: { deal: Deal; onReason: (d: Deal, k: MenuKind) => void }) {
  const s = useStore()
  const [menu, setMenu] = useState(false)
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: deal.id })
  // The nearer a deliverable's date, the hotter the card looks
  const due = dueFor(s, { deal_id: deal.id })
  const heat = due ? heatOf(due.date) : null
  return (
    <div ref={setNodeRef} className={cn('group relative rounded-lg border bg-card p-3 transition-all duration-150', deal.idle && 'opacity-75', heat && HEAT_STYLE[heat].card, deal.important && !heat && 'border-emerald-oak/50', isDragging ? 'border-dashed border-primary/50 opacity-40' : 'hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg hover:shadow-black/10')}>
      {(heat === 'due' || heat === 'late') && <span aria-hidden className="pointer-events-none absolute -right-1 -top-1 flex size-2.5"><span className="absolute inline-flex size-full animate-ping rounded-full bg-[#d2452c] opacity-70" /><span className="relative inline-flex size-2.5 rounded-full bg-[#d2452c]" /></span>}
      {heat && heat !== 'cool' && <span aria-hidden className={cn('pointer-events-none absolute inset-0 rounded-lg bg-gradient-to-br to-transparent', heat === 'warm' ? 'from-[#e4c386]/12' : heat === 'hot' ? 'from-[#e07b39]/14' : 'from-[#d2452c]/16')} />}
      <div {...listeners} {...attributes} className="relative cursor-grab touch-none active:cursor-grabbing" onClick={() => !isDragging && s.openDeal(deal.id)}>
        <DealCardBody deal={deal} />
      </div>
      <button onClick={(e) => { e.stopPropagation(); s.toggleImportant(deal.id) }} aria-pressed={deal.important} aria-label={deal.important ? 'Remove important highlight' : 'Highlight as important'} title={deal.important ? 'Important: click to remove the highlight' : 'Click to highlight as important'} className={cn('relative -mx-3 -mb-3 mt-2.5 block h-2 w-[calc(100%+1.5rem)] rounded-b-[7px] transition-colors', deal.important ? 'bg-emerald-oak shadow-[0_0_10px_rgba(63,155,88,0.55)] hover:brightness-95' : 'bg-foreground/[0.05] hover:bg-emerald-oak/40')} />
      <button onClick={(e) => { e.stopPropagation(); setMenu(!menu) }} aria-label={`Actions for ${deal.property}`} className="absolute right-1.5 top-1.5 rounded p-1 text-muted-foreground opacity-0 transition-opacity hover:bg-accent focus:opacity-100 group-hover:opacity-100">
        <MoreVertical className="size-3.5" />
      </button>
      {menu && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setMenu(false)} />
          <div className="absolute right-1.5 top-8 z-50 w-48 overflow-hidden rounded-md border bg-popover shadow-2xl">
            <button onClick={() => { setMenu(false); s.openDeal(deal.id) }} className="block w-full px-3 py-2 text-left text-[13px] hover:bg-accent">View details</button>
            <button onClick={() => { setMenu(false); s.openDeal(deal.id, 'capital') }} className="block w-full px-3 py-2 text-left text-[13px] hover:bg-accent">Capital stack and sharing</button>
            <button onClick={() => { setMenu(false); s.planEvent({ kind: 'Deliverable', deliverable: 'Soft Quote / Term Sheet', deal_id: deal.id, assignees: ['Charlie Thomas', 'Devin Hunter'] }) }} className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] hover:bg-accent"><CalendarPlus className="size-3.5" />Set a deliverable date</button>
            {IDLE_STAGES.includes(deal.stage) && <button onClick={() => { setMenu(false); s.toggleIdle(deal.id) }} className="block w-full px-3 py-2 text-left text-[13px] hover:bg-accent">{deal.idle ? 'Mark active' : 'Mark idle'}</button>}
            <button onClick={() => { setMenu(false); s.trackForNpl(deal.id) }} className="block w-full px-3 py-2 text-left text-[13px] text-violet-700 hover:bg-accent dark:text-violet-300">Track for NPL eligibility</button>
            <button onClick={() => { setMenu(false); onReason(deal, 'Disqualified') }} className="block w-full px-3 py-2 text-left text-[13px] text-amber-700 hover:bg-accent dark:text-amber-300">Disqualify</button>
            <button onClick={() => { setMenu(false); onReason(deal, 'Lost') }} className="block w-full px-3 py-2 text-left text-[13px] text-red-600 hover:bg-accent dark:text-red-300">Mark lost</button>
          </div>
        </>
      )}
    </div>
  )
}

function Column({ stage, deals, onReason }: { stage: Stage; deals: Deal[]; onReason: (d: Deal, k: MenuKind) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: stage })
  const [showIdle, setShowIdle] = useState(false)
  const active = deals.filter((d) => !d.idle)
  const idle = deals.filter((d) => d.idle)
  const total = deals.reduce((a, d) => a + d.loan_amount, 0)
  return (
    <div className="flex min-w-[236px] flex-1 basis-0 flex-col">
      <div className="mb-2 flex items-center gap-2 px-1">
        <span className="size-2 rounded-full" style={{ background: STAGE_HEX[stage] }} />
        <h3 className="text-[13px] font-semibold">{stage}</h3>
        <span className="text-xs text-muted-foreground">{deals.length}</span>
        <span className="ml-auto text-xs font-medium tabular-nums text-muted-foreground">{fmtUsd(total)}</span>
      </div>
      <div ref={setNodeRef} className={cn('flex min-h-[180px] flex-1 flex-col gap-2 rounded-xl p-2 ring-2 ring-inset transition-all duration-150', isOver ? 'bg-primary/10 ring-primary/60' : 'bg-foreground/[0.025] ring-transparent')}>
        {active.map((d) => <DealCard key={d.id} deal={d} onReason={onReason} />)}
        {deals.length === 0 && <div className={cn('rounded-lg border border-dashed py-8 text-center text-xs', isOver ? 'border-primary text-foreground' : 'text-muted-foreground')}>Drop a deal here</div>}
        {idle.length > 0 && (
          <>
            <button onClick={() => setShowIdle(!showIdle)} className="mt-1 flex items-center gap-1.5 rounded-md px-1.5 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"><Moon className="size-3.5" />{idle.length} idle {showIdle ? '(hide)' : '(show)'}</button>
            {showIdle && idle.map((d) => <DealCard key={d.id} deal={d} onReason={onReason} />)}
          </>
        )}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- funnel and map (REcap+ dashboard pieces)
function Funnel() {
  const { metrics } = useStore()
  const max = Math.max(1, ...metrics.byStage.map((r) => r.total))
  return (
    <Card>
      <CardHead title="Pipeline funnel" desc="Loan amount by stage" />
      <div className="flex flex-col gap-3.5 p-6">
        {metrics.byStage.map((r) => (
          <div key={r.stage} className="grid grid-cols-[96px_1fr_auto] items-center gap-3 text-sm">
            <span className="flex items-center gap-2 font-medium"><span className="size-2 rounded-full" style={{ background: STAGE_HEX[r.stage] }} />{r.stage}</span>
            <span className="h-5 overflow-hidden rounded bg-muted"><span className="block h-full rounded transition-all duration-700" style={{ width: `${Math.max(3, (r.total / max) * 100)}%`, background: STAGE_HEX[r.stage] }} /></span>
            <span className="w-28 text-right tabular-nums"><span className="font-semibold" title={fmtFull(r.total)}>{fmtUsd(r.total)}</span><span className="ml-2 text-xs text-muted-foreground">{r.count}</span></span>
          </div>
        ))}
      </div>
    </Card>
  )
}

const TERRITORIES = new Set(['60', '66', '69', '72', '78'])
const projection = geoAlbersUsa().scale(1070).translate([480, 300])
const path = geoPath(projection)
const states = (feature(usTopo as unknown as Topology, (usTopo as unknown as Topology).objects.states) as unknown as FeatureCollection<Geometry>).features.filter((f) => !TERRITORIES.has(String(f.id)))
const colorFor = (d: Deal) => (d.stage === 'Disqualified' || d.stage === 'Lost' ? CLOSED_HEX : STAGE_HEX[d.stage] ?? '#8b5cf6')

export function DealMap({ deals, title = 'Deal map' }: { deals: Deal[]; title?: string }) {
  const s = useStore()
  const [hover, setHover] = useState<string | null>(null)
  const points = useMemo(() => deals.flatMap((d) => { const p = d.lat && d.lng ? projection([d.lng, d.lat]) : null; return p ? [{ d, x: p[0], y: p[1] }] : [] }), [deals])
  const hovered = points.find((p) => p.d.id === hover)
  return (
    <Card>
      <CardHead title={title} desc={`${points.length} of ${deals.length} deals plotted`} action={<div className="hidden flex-wrap justify-end gap-x-3 gap-y-1 text-xs text-muted-foreground lg:flex">{ACTIVE_STAGES.map((st) => <span key={st} className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: STAGE_HEX[st] }} />{st}</span>)}</div>} />
      <div className="relative p-3 sm:p-5">
        <svg viewBox="0 0 960 600" className="w-full" role="img" aria-label="Map of the United States with a dot for each deal, coloured by stage">
          <g>{states.map((f) => <path key={String(f.id)} d={path(f) ?? ''} className="fill-accent stroke-foreground/15" strokeWidth={1} />)}</g>
          {points.map(({ d, x, y }) => (
            <g key={d.id} transform={`translate(${x},${y})`} className="cursor-pointer" onMouseEnter={() => setHover(d.id)} onMouseLeave={() => setHover(null)} onClick={() => s.openDeal(d.id)}>
              <circle r={hover === d.id ? 16 : 11} style={{ fill: colorFor(d) }} opacity={0.2} className="transition-all" />
              <circle r={hover === d.id ? 7 : 5} style={{ fill: colorFor(d) }} strokeWidth={1.5} className="stroke-background transition-all" />
            </g>
          ))}
        </svg>
        {hovered && (
          <div className="pointer-events-none absolute z-10 w-56 -translate-x-1/2 -translate-y-full rounded-lg border bg-popover p-3 text-xs shadow-2xl" style={{ left: `${(hovered.x / 960) * 100}%`, top: `calc(${(hovered.y / 600) * 100}% - 4px)` }}>
            <p className="text-sm font-semibold">{hovered.d.property}</p>
            <p className="text-muted-foreground">{hovered.d.city}, {hovered.d.state} · {hovered.d.asset_class}</p>
            <p className="mt-1.5 flex items-center justify-between"><span className="font-mono">{fmtUsd(hovered.d.loan_amount)}</span><Badge tone="outline">{hovered.d.stage}</Badge></p>
          </div>
        )}
      </div>
    </Card>
  )
}

// ---------------------------------------------------------------- page
export function OverviewPage() {
  const s = useStore()
  const [q, setQ] = useState('')
  const [asset, setAsset] = useState('')
  const [type, setType] = useState('')
  const [who, setWho] = useState('')
  const [dragId, setDragId] = useState<string | null>(null)
  const [reason, setReason] = useState<{ deal: Deal; kind: MenuKind } | null>(null)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))
  const m = s.metrics

  const active = useMemo(() => {
    const t = q.trim().toLowerCase()
    return s.deals.filter((d) => {
      if (!(ACTIVE_STAGES as readonly string[]).includes(d.stage)) return false
      if (asset && d.asset_class !== asset) return false
      if (type && d.loan_type !== type) return false
      if (who && d.assigned_to !== who) return false
      return !t || [d.property, d.borrower, d.contact_name, d.city, d.state].join(' ').toLowerCase().includes(t)
    })
  }, [s.deals, q, asset, type, who])
  const dragging = dragId ? s.deals.find((d) => d.id === dragId) : null
  const recent = useMemo(() => [...s.history].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 7), [s.history])
  const onEnd = (e: DragEndEvent) => { setDragId(null); if (e.over) s.changeStage(String(e.active.id), e.over.id as Stage) }
  const filtered = q || asset || type || who
  const escrowNext = [...m.escrow].sort((a, b) => (a.expected_close ?? '').localeCompare(b.expected_close ?? ''))[0]

  return (
    <div>
      <PageHead grid title="Good to see you," name={s.user} desc="Drag a deal between stages, or open it to work the record. Escrow opens a loan file on the Clients tab; Financed starts servicing." />
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active pipeline" value={fmtUsd(m.pipeline)} trend="+12.4%" foot={`${m.liveCount} live deals`} sub="Intake through escrow" />
        <StatCard label="In escrow" value={String(m.escrow.length)} trend={escrowNext?.expected_close ? `next ${timeAgo(escrowNext.expected_close).replace(' ago', '')}` : undefined} foot={escrowNext ? `${escrowNext.property} closes first` : 'Nothing in escrow'} sub={`${fmtUsd(m.escrow.reduce((a, d) => a + d.loan_amount, 0))} closing`} />
        <StatCard label="Loans being serviced" value={fmtUsd(m.book)} trend="+3" foot={`${s.loans.filter((l) => l.status === 'Funded' || l.status === 'Extended').length} funded loans`} sub="Principal outstanding" />
        <StatCard label="Partner capital" value={fmtUsd(m.partnerFunded)} trend={`+${fmtUsd(m.committedPartner)}`} foot="Funded by partners" sub={`${fmtUsd(m.committedPartner)} committed or indicated`} />
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by borrower, property or city" aria-label="Filter deals" className={cn(inputCls, 'pl-9')} />
        </div>
        <select value={asset} onChange={(e) => setAsset(e.target.value)} aria-label="Asset class" className={cn(inputCls, 'w-auto')}><option value="">All asset classes</option>{ASSET_CLASSES.map((a) => <option key={a}>{a}</option>)}</select>
        <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Loan type" className={cn(inputCls, 'w-auto')}><option value="">All loan types</option>{LOAN_TYPES.map((a) => <option key={a}>{a}</option>)}</select>
        <select value={who} onChange={(e) => setWho(e.target.value)} aria-label="Assigned to" className={cn(inputCls, 'w-auto')}><option value="">Everyone</option>{TEAM_NAMES.map((a) => <option key={a}>{a}</option>)}</select>
        {filtered && <button onClick={() => { setQ(''); setAsset(''); setType(''); setWho('') }} className="text-xs text-primary hover:underline">Clear filters</button>}
        <span className="ml-auto flex items-center gap-3 text-xs text-muted-foreground">
          <span className="hidden items-center gap-1.5 md:flex"><span className="h-1.5 w-4 rounded-full bg-emerald-oak" />Partner committed<span className="ml-2 h-1.5 w-4 rounded-full bg-primary" />Indicated</span>
          {active.length} deal{active.length === 1 ? '' : 's'} shown
        </span>
      </div>

      <DndContext sensors={sensors} onDragStart={(e) => setDragId(String(e.active.id))} onDragEnd={onEnd} onDragCancel={() => setDragId(null)}>
        <div className="-mx-4 mt-4 overflow-x-auto px-4 pb-4 lg:-mx-8 lg:px-8 2xl:-mx-10 2xl:px-10">
          <div className="flex min-w-[1240px] gap-3">
            {ACTIVE_STAGES.map((st) => <Column key={st} stage={st} deals={active.filter((d) => d.stage === st)} onReason={(deal, kind) => setReason({ deal, kind })} />)}
          </div>
        </div>
        <DragOverlay>{dragging && <div className="w-[256px] rotate-[1.5deg] cursor-grabbing rounded-lg border border-primary/60 bg-card p-3 shadow-2xl"><DealCardBody deal={dragging} /></div>}</DragOverlay>
      </DndContext>

      <div className="mt-2 grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <DealMap deals={s.deals.filter((d) => d.stage !== 'NPL Eligibility')} />
        <div className="grid content-start gap-5">
          <Funnel />
          <Card>
            <CardHead title="Recent activity" desc="Stage changes across the pipeline" />
            <ul className="flex flex-col gap-3.5 p-6">
              {recent.map((h) => {
                const d = s.deals.find((x) => x.id === h.deal_id)
                if (!d) return null
                return (
                  <li key={h.id} className="flex items-start gap-3 text-sm">
                    <Avatar name={h.by} />
                    <button onClick={() => s.openDeal(d.id)} className="min-w-0 flex-1 text-left hover:text-primary"><span className="block truncate font-medium">{d.property}</span><span className="block text-xs text-muted-foreground">{h.from ? `${h.from} to ${h.to}` : `Created in ${h.to}`}</span></button>
                    <span className="shrink-0 text-xs text-muted-foreground">{timeAgo(h.at)}</span>
                  </li>
                )
              })}
            </ul>
          </Card>
        </div>
      </div>
      {reason && <ReasonDialog deal={reason.deal} kind={reason.kind} onClose={() => setReason(null)} />}
    </div>
  )
}
