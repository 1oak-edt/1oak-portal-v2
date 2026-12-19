// Internal prospecting: 1Oak's capital-raising pipeline. Demo: kept in memory.
// A sheet (.xlsx or .csv) is read in the browser, its values are simplified (type, fit, state, asset focus),
// and each row becomes a prospect the team can assign, reach out to, and work through in outreach blocks.
import { useMemo, useRef, useState } from 'react'
import { Ban, CalendarPlus, ChevronLeft, ChevronRight, Download, FileSpreadsheet, History, RotateCcw, Search, Trash2, Upload, UserPlus, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { SHEET_ERROR, readSheet, type Sheet } from '@/lib/sheet'
import { Avatar, Badge, Btn, Card, Empty, Modal, PageHead, StatCard, inputCls, labelCls } from '@/ui'
import { CLIENT_TYPES, FITS, PROSPECT_FLAGS, PROSPECT_TYPES, TOUCH_KINDS, PROSPECT_STATUSES, STAFF_NAMES, type Prospect, type ProspectFlag, type TouchKind, type ProspectInput, type ProspectStatus } from './data'
import { companyKey, domainOf, normAssets, normEmail, normFit, normLinkedIn, normPhone, normState, normType, normWebsite, shortNote } from './normalize'
import { BlocksList, ChannelBar, DqModal, FIT_TONE, FLAG_META, KIND_HUE, KIND_META, allChannelsReached, NewBlockModal, ProspectRecord, STATUS_TONE, ago, contactLine, displayName, useBanking } from './outreach'
import { TemplateBank } from './templates'
import { InquiriesList, useUnseenInquiries } from './inquiries'
import { FormDList, openFormDCount } from './formd'
import { useAdmin } from './store'

// Columns the importer understands. Order matters: each sheet column is claimed by the first field that matches it.
const FIELDS = [
  { key: 'linkedin', label: 'LinkedIn', match: /linked ?in/i },
  { key: 'website', label: 'Website', match: /(website|web site|\burl\b|domain|\bsite\b)/i },
  { key: 'email', label: 'Email', match: /e-?mail/i },
  { key: 'phone', label: 'Phone', match: /(phone|mobile|cell|\btel\b)/i },
  { key: 'type', label: 'Type', match: /(^type$|client type|organi[sz]ation type|structure|category|segment)/i },
  { key: 'company', label: 'Company', match: /(company|firm|organi[sz]ation|business|entity|investor)/i },
  { key: 'name', label: 'Contact name', match: /^(full[ _]?name|name|contact([ _]?name)?|first[ _]?name|owner([ _]?name)?|decision maker)$/i },
  { key: 'fit', label: 'Fit', match: /(\bfit\b|priority|tier|screen)/i },
  { key: 'market', label: 'State', match: /(state|market|city|metro|location|region|geography)/i },
  { key: 'assets', label: 'Asset focus', match: /(asset|focus|property type)/i },
  { key: 'note', label: 'Note', match: /(note|evidence|description|summary|comment)/i },
  { key: 'source', label: 'Source', match: /^source$/i },
] as const
type FieldKey = (typeof FIELDS)[number]['key']
type Mapping = Record<FieldKey, number> // column index, or -1 when the sheet has no such column

const TEMPLATE = 'data:text/csv;charset=utf-8,' + encodeURIComponent('Company,Contact name,Type,Fit,State,Asset focus,Email,Phone,Website,LinkedIn,Note,Source\nExample Capital,Jane Example,Family office,High,TX,"Multifamily, Land",jane@example.com,(512) 010-0199,https://example.com/,https://www.linkedin.com/in/example,Buys 20 to 80 unit multifamily,Conference list\n')
const PAGE = 50

const guess = (headers: string[]): Mapping => {
  const taken = new Set<number>()
  const out = {} as Mapping
  for (const f of FIELDS) {
    const i = headers.findIndex((h, idx) => !taken.has(idx) && f.match.test(h))
    out[f.key] = i
    if (i >= 0) taken.add(i)
  }
  return out
}

function ImportModal({ sheet, onClose }: { sheet: Sheet; onClose: () => void }) {
  const a = useAdmin()
  const [map, setMap] = useState<Mapping>(() => guess(sheet.headers))
  const [assign, setAssign] = useState('')
  const [saving, setSaving] = useState(false)
  // "First name" + "Last name" columns are joined into one contact name
  const lastIdx = /^first/i.test(sheet.headers[map.name] ?? '') ? sheet.headers.findIndex((h) => /^(last|sur)[ _]?name$/i.test(h)) : -1
  const built = useMemo(() => {
    // A row is a duplicate when its email, website domain or company name is already a prospect (or appeared earlier in the sheet)
    const seen = new Set<string>()
    for (const p of a.prospects) [p.email && `e:${p.email}`, p.website && `d:${domainOf(p.website)}`, p.company && `c:${companyKey(p.company)}`].forEach((k) => k && seen.add(k))
    const cell = (r: string[], k: FieldKey) => (map[k] >= 0 ? r[map[k]] ?? '' : '')
    let skipped = 0, dupes = 0
    const list: ProspectInput[] = []
    for (const r of sheet.rows) {
      const contact = [cell(r, 'name'), lastIdx >= 0 ? r[lastIdx] ?? '' : ''].filter(Boolean).join(' ').trim()
      const company = cell(r, 'company').trim()
      if (!contact && !company) { skipped++; continue }
      const email = normEmail(cell(r, 'email'))
      const website = normWebsite(cell(r, 'website'))
      const keys = [email && `e:${email}`, website && `d:${domainOf(website)}`, company && `c:${companyKey(company)}`].filter(Boolean) as string[]
      if (keys.some((k) => seen.has(k))) { dupes++; continue }
      keys.forEach((k) => seen.add(k))
      list.push({
        name: contact || company, company, email, phone: normPhone(cell(r, 'phone')), website, linkedin: normLinkedIn(cell(r, 'linkedin')),
        market: normState(cell(r, 'market')), type: normType(cell(r, 'type')), fit: normFit(cell(r, 'fit')), assets: normAssets(cell(r, 'assets')),
        note: shortNote(cell(r, 'note')), source: /^https?:\/\//i.test(cell(r, 'source').trim()) ? sheet.file : cell(r, 'source').trim() || sheet.file, status: 'New', assignee: null,
      })
    }
    return { list, skipped, dupes }
  }, [sheet, map, lastIdx, a.prospects])
  const run = async () => {
    setSaving(true)
    const n = await a.addProspects(built.list.map((p, i) => ({ ...p, assignee: assign === 'split' ? STAFF_NAMES[i % STAFF_NAMES.length] : assign || null })), sheet.file)
    setSaving(false)
    if (!n) return // the store has already said the save failed; keep the sheet open to retry
    a.notify(`${n} prospect${n === 1 ? '' : 's'} added from ${sheet.file}`)
    onClose()
  }
  const count = (f: (p: ProspectInput) => boolean) => built.list.filter(f).length
  return (
    <Modal title="Turn this sheet into prospects" onClose={onClose} wide>
      <p className="flex items-center gap-2 text-sm"><FileSpreadsheet className="size-4 shrink-0 text-primary" /><span className="min-w-0 truncate font-medium">{sheet.file}</span><span className="shrink-0 text-muted-foreground">· {sheet.rows.length} rows</span></p>
      <p className="mb-2 mt-5 text-sm font-medium">Match the sheet's columns</p>
      <div className="grid gap-3 sm:grid-cols-3">
        {FIELDS.map((f) => (
          <div key={f.key}>
            <label htmlFor={`map-${f.key}`} className={labelCls}>{f.label}</label>
            <select id={`map-${f.key}`} value={map[f.key]} onChange={(e) => setMap({ ...map, [f.key]: Number(e.target.value) })} className={inputCls}>
              <option value={-1}>Not in this sheet</option>
              {sheet.headers.map((h, i) => <option key={i} value={i}>{h || `Column ${i + 1}`}</option>)}
            </select>
          </div>
        ))}
      </div>
      {lastIdx >= 0 && <p className="mt-2 text-xs text-muted-foreground">"{sheet.headers[map.name]}" and "{sheet.headers[lastIdx]}" will be joined into one name.</p>}
      <p className="mt-3 text-xs text-muted-foreground">Values are simplified as they come in: type becomes one of {PROSPECT_TYPES.join(', ')}; fit becomes High, Medium or Low; state becomes a two-letter code; asset focus becomes short tags.</p>
      <div className="mt-5">
        <label htmlFor="imp-assign" className={labelCls}>Assign these prospects to</label>
        <select id="imp-assign" value={assign} onChange={(e) => setAssign(e.target.value)} className={inputCls}>
          <option value="">Leave unassigned for now</option>
          <option value="split">Split evenly across the team</option>
          {STAFF_NAMES.map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
      {built.list.length > 0 && (
        <>
          <div className="mt-5 overflow-x-auto rounded-lg border">
            <table className="w-full min-w-[560px] text-left text-xs">
              <thead><tr className="border-b text-muted-foreground"><th className="px-3 py-2 font-medium">Company</th><th className="px-3 py-2 font-medium">Type</th><th className="px-3 py-2 font-medium">Fit</th><th className="px-3 py-2 font-medium">State</th><th className="px-3 py-2 font-medium">Email</th></tr></thead>
              <tbody className="divide-y">{built.list.slice(0, 4).map((p, i) => <tr key={i}><td className="px-3 py-2">{displayName(p as Prospect)}</td><td className="px-3 py-2">{p.type}</td><td className="px-3 py-2">{p.fit}</td><td className="px-3 py-2">{p.market}</td><td className="px-3 py-2">{p.email}</td></tr>)}</tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">{count((p) => p.fit === 'High')} high fit · {count((p) => !!p.email)} with email · {count((p) => !!p.phone)} with phone · {count((p) => !!p.website)} with website</p>
        </>
      )}
      <p className="mt-3 text-xs text-muted-foreground">
        {built.list.length} of {sheet.rows.length} rows will become prospects.
        {built.dupes > 0 && ` ${built.dupes} skipped because the email, website or company is already a prospect.`}
        {built.skipped > 0 && ` ${built.skipped} skipped because they have no name or company.`}
      </p>
      <div className="mt-5 flex justify-end gap-2"><Btn onClick={onClose}>Cancel</Btn><Btn variant="primary" disabled={!built.list.length || saving} onClick={() => void run()}>{saving ? 'Saving…' : `Create ${built.list.length} prospect${built.list.length === 1 ? '' : 's'}`}</Btn></div>
    </Modal>
  )
}

// The two banks above the regular list: prospects who have shown interest, and ones the team has marked as a priority
function Banks({ list, onOpen }: { list: Prospect[]; onOpen: (id: string) => void }) {
  const bank = useBanking()
  return (
    <div className="mb-5 grid gap-5 lg:grid-cols-2">
      {PROSPECT_FLAGS.map((f) => {
        const { label, Icon, tone } = FLAG_META[f]
        const rows = list.filter((p) => p.flag === f).sort((x, y) => (y.lastTouchAt ?? y.at).localeCompare(x.lastTouchAt ?? x.at))
        return (
          <Card key={f} className="overflow-hidden">
            <div className="flex items-center gap-2 border-b px-4 py-3">
              <Icon className={cn('size-4', tone)} />
              <h3 className="text-sm font-semibold">{label}</h3>
              <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-muted-foreground">{rows.length}</span>
              <span className="ml-auto text-xs text-muted-foreground">{f === 'Interested' ? 'Replied, engaged or booked a meeting' : 'Marked by the team to work first'}</span>
            </div>
            {rows.length ? (
              <ul className="max-h-72 divide-y overflow-y-auto">
                {rows.map((p) => {
                  const last = p.touches.reduce<Prospect['touches'][number] | null>((m, t) => (!m || t.at > m.at ? t : m), null)
                  return (
                    <li key={p.id} className="flex items-center gap-3 px-4 py-2.5 hover:bg-accent/50">
                      <button onClick={() => onOpen(p.id)} className="min-w-0 flex-1 text-left">
                        <span className="flex items-center gap-1.5"><span className="block min-w-0 truncate text-sm font-medium hover:text-primary">{displayName(p)}</span></span>
                        <span className="block truncate text-xs text-muted-foreground">{[p.type, p.market, `${p.fit} fit`, last ? `${KIND_META[last.kind]?.short ?? last.kind} ${ago(last.at)}` : 'not contacted yet'].filter(Boolean).join(' · ')}</span>
                      </button>
                      <Badge tone={STATUS_TONE[p.status]}>{p.status}</Badge>
                      {p.assignee ? <Avatar name={p.assignee} /> : <span className="size-7 shrink-0 rounded-full border border-dashed" title="Unassigned" />}
                      <button onClick={() => bank.flag([p.id], null)} aria-label={`Move ${displayName(p)} back to the prospect list`} title="Back to the prospect list" className="rounded p-1 text-muted-foreground hover:text-foreground"><X className="size-4" /></button>
                    </li>
                  )
                })}
              </ul>
            ) : <p className="px-4 py-6 text-center text-sm text-muted-foreground">{f === 'Interested' ? 'Nobody yet. Logging "Meeting booked" moves a prospect here, or use the thumbs-up on any row.' : 'Nobody yet. Use the star on any row to mark a priority.'}</p>}
          </Card>
        )
      })}
    </div>
  )
}

// Every upload, so one can be removed as a whole. Uploads from before uploads were tracked are grouped by the day they
// were added and by whether their Source column held research links (one sheet) or list names (another).
type UploadGroup = { key: string; label: string; detail: string; at: string; ids: string[]; worked: number }
function uploadGroups(list: Prospect[]): UploadGroup[] {
  const groups = new Map<string, UploadGroup & { sources: Set<string> }>()
  for (const p of list) {
    const links = /^https?:\/\//i.test(p.source)
    const key = p.importId || `legacy|${p.at}|${links ? 'links' : 'named'}`
    let g = groups.get(key)
    if (!g) {
      g = { key, label: p.importFile, detail: '', at: p.at, ids: [], worked: 0, sources: new Set() }
      groups.set(key, g)
    }
    g.ids.push(p.id)
    if (p.touches.length || p.comments.length || p.flag || p.assignee) g.worked++
    if (!links && p.source) g.sources.add(p.source.split(' + ')[0])
    if (!p.importId) g.label = links ? 'Sheet with research links in its Source column' : 'Sheet from the earlier upload'
  }
  return [...groups.values()].map(({ sources, ...g }) => ({ ...g, detail: sources.size ? `Sources: ${[...sources].slice(0, 3).join(', ')}${sources.size > 3 ? '…' : ''}` : g.detail })).sort((x, y) => y.at.localeCompare(x.at) || y.ids.length - x.ids.length)
}

function UploadsModal({ onClose }: { onClose: () => void }) {
  const a = useAdmin()
  const [confirming, setConfirming] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const groups = uploadGroups(a.prospects)
  const remove = async (g: UploadGroup) => {
    setBusy(true)
    const ok = await a.removeProspects(g.ids)
    setBusy(false)
    setConfirming(null)
    if (ok) a.notify(`${g.ids.length} prospects from that upload deleted`)
  }
  return (
    <Modal title="Uploads" onClose={onClose} wide>
      <p className="mb-4 text-sm text-muted-foreground">Every sheet uploaded to Prospecting. Deleting an upload removes all of its prospects for the whole team, including their reachouts and notes.</p>
      {groups.length ? (
        <ul className="grid gap-2">
          {groups.map((g) => (
            <li key={g.key} className="rounded-lg border p-3">
              <div className="flex flex-wrap items-center gap-3">
                <FileSpreadsheet className="size-5 shrink-0 text-primary" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{g.label}</p>
                  <p className="text-xs text-muted-foreground">{g.ids.length} prospect{g.ids.length === 1 ? '' : 's'} · added {g.at || 'on an unknown date'}{g.detail && ` · ${g.detail}`}</p>
                  {g.worked > 0 && <p className="text-xs text-amber-700 dark:text-amber-300">{g.worked} already worked: assigned, contacted, noted or banked</p>}
                </div>
                {confirming === g.key
                  ? <span className="flex items-center gap-2"><Btn size="sm" variant="danger" disabled={busy} onClick={() => void remove(g)}>{busy ? 'Deleting…' : `Delete ${g.ids.length}`}</Btn><Btn size="sm" onClick={() => setConfirming(null)}>Keep</Btn></span>
                  : <Btn size="sm" variant="ghost" onClick={() => setConfirming(g.key)}><Trash2 />Delete upload</Btn>}
              </div>
            </li>
          ))}
        </ul>
      ) : <Empty>No uploads yet.</Empty>}
    </Modal>
  )
}

// The colours of the coverage bar, in the column heading
function ChannelKey() {
  return (
    <span className="group relative inline-flex">
      <span className="flex size-4 cursor-help items-center justify-center rounded-full border text-[9px]" tabIndex={0} aria-label="What the coloured bar means">?</span>
      <span role="tooltip" className="pointer-events-none absolute left-1/2 top-6 z-20 hidden w-52 -translate-x-1/2 rounded-md border bg-popover p-2.5 text-left font-normal text-foreground shadow-xl group-focus-within:block group-hover:block">
        <span className="mb-1.5 block text-muted-foreground">One cell per channel, filled once used:</span>
        {TOUCH_KINDS.map((k) => <span key={k} className="flex items-center gap-2 py-0.5"><span className={cn('h-1.5 w-5 rounded-full', KIND_HUE[k])} />{KIND_META[k].short}</span>)}
        <span className="mt-1.5 block text-muted-foreground">Rows turn faint green when all four are done.</span>
      </span>
    </span>
  )
}

// Monday 00:00 local time, `offset` weeks from this one, as an ISO timestamp (touches store `at` the same way)
const mondayIso = (offset: number) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + offset * 7); return d.toISOString() }
// Prospect-type colours for the donut and its legend (Tailwind's colour variables, so both modes work)
const TYPE_HUE = ['var(--primary)', 'var(--color-sky-500)', 'var(--color-violet-500)', 'var(--color-teal-500)', 'var(--color-rose-500)', 'var(--color-amber-600)', 'var(--color-lime-500)', 'var(--color-indigo-500)', 'var(--color-orange-500)', 'var(--color-cyan-500)']
const typeHue = (i: number) => TYPE_HUE[i % TYPE_HUE.length]

// The week at a glance: reachouts per team member split by channel, and the types of prospect those reachouts went to
function WeekDashboard({ prospects }: { prospects: Prospect[] }) {
  const [offset, setOffset] = useState(0)
  const from = mondayIso(offset), to = mondayIso(offset + 1)
  const { people, totals, types, reached } = useMemo(() => {
    const blank = () => Object.fromEntries(TOUCH_KINDS.map((k) => [k, 0])) as Record<TouchKind, number>
    const per = new Map<string, Record<TouchKind, number>>(STAFF_NAMES.map((s) => [s, blank()]))
    const totals = blank()
    const byType = new Map<string, number>()
    let reached = 0
    for (const p of prospects) {
      const week = p.touches.filter((t) => t.at >= from && t.at < to)
      if (!week.length) continue
      reached++
      const t = p.type || 'Type not set'
      byType.set(t, (byType.get(t) ?? 0) + 1)
      for (const x of week) {
        // Prospecting metrics belong to the three associates only
        if (!per.has(x.by)) continue
        per.get(x.by)![x.kind]++
        totals[x.kind]++
      }
    }
    const people = [...per].map(([name, kinds]) => ({ name, kinds, total: TOUCH_KINDS.reduce((n, k) => n + kinds[k], 0) })).sort((x, y) => y.total - x.total)
    return { people, totals, types: [...byType].sort((x, y) => y[1] - x[1]), reached }
  }, [prospects, from, to])
  const all = TOUCH_KINDS.reduce((n, k) => n + totals[k], 0)
  const top = Math.max(1, ...people.map((p) => p.total))
  const label = offset === 0 ? 'This week' : offset === -1 ? 'Last week' : `Week of ${new Date(from).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
  const range = `${new Date(from).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} to ${new Date(new Date(to).getTime() - 1).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
  let acc = 0
  const stops = types.map(([, n], i) => { const s = acc; acc += (n / Math.max(1, reached)) * 100; return `${typeHue(i)} ${s}% ${acc}%` })

  return (
    <div className="mb-5 grid gap-5 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <div className="flex flex-wrap items-center gap-2 border-b px-4 py-3">
          <h3 className="text-sm font-semibold">Reachouts by associate</h3>
          <span className="text-xs text-muted-foreground">{label} · {range}</span>
          <span className="ml-auto flex items-center gap-1">
            <Btn size="icon" variant="ghost" onClick={() => setOffset(offset - 1)} aria-label="Previous week"><ChevronLeft /></Btn>
            {offset !== 0 && <button onClick={() => setOffset(0)} className="px-1 text-xs text-muted-foreground hover:text-foreground">This week</button>}
            <Btn size="icon" variant="ghost" disabled={offset >= 0} onClick={() => setOffset(offset + 1)} aria-label="Next week"><ChevronRight /></Btn>
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th className="px-4 py-2 font-medium">Team member</th>
                {TOUCH_KINDS.map((k) => { const Icon = KIND_META[k].Icon; return <th key={k} className="px-2 py-2 text-right font-medium"><span className="inline-flex items-center gap-1.5"><span className={cn('size-2 rounded-full', KIND_HUE[k])} /><Icon className="size-3.5" />{KIND_META[k].short}</span></th> })}
                <th className="px-4 py-2 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {people.map((p) => (
                <tr key={p.name}>
                  <td className="px-4 py-2.5">
                    <span className="flex items-center gap-2"><Avatar name={p.name} /><span className="w-16 shrink-0 font-medium">{p.name}</span>
                      <span className="flex h-2 min-w-16 flex-1 overflow-hidden rounded-full bg-foreground/5" title={TOUCH_KINDS.map((k) => `${KIND_META[k].short} ${p.kinds[k]}`).join(' · ')}>
                        {TOUCH_KINDS.map((k) => p.kinds[k] > 0 && <span key={k} className={KIND_HUE[k]} style={{ width: `${(p.kinds[k] / top) * 100}%` }} />)}
                      </span>
                    </span>
                  </td>
                  {TOUCH_KINDS.map((k) => <td key={k} className={cn('px-2 py-2.5 text-right tabular-nums', !p.kinds[k] && 'text-muted-foreground/60')}>{p.kinds[k]}</td>)}
                  <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{p.total}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t bg-muted/40 text-sm">
                <td className="px-4 py-2.5 font-medium">Team total</td>
                {TOUCH_KINDS.map((k) => <td key={k} className="px-2 py-2.5 text-right tabular-nums"><span className="font-semibold">{totals[k]}</span>{all > 0 && <span className="ml-1 text-xs text-muted-foreground">{Math.round((totals[k] / all) * 100)}%</span>}</td>)}
                <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{all}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </Card>

      <Card>
        <div className="flex items-center gap-2 border-b px-4 py-3">
          <h3 className="text-sm font-semibold">Who was reached</h3>
          <span className="ml-auto text-xs text-muted-foreground">{reached} prospect{reached === 1 ? '' : 's'} · {label.toLowerCase()}</span>
        </div>
        {types.length ? (
          <div className="flex items-start gap-5 p-4">
            <div className="relative size-24 shrink-0 rounded-full" style={{ background: `conic-gradient(${stops.join(', ')})` }} aria-hidden>
              <div className="absolute inset-3 flex flex-col items-center justify-center rounded-full bg-card"><span className="text-lg font-semibold tabular-nums leading-none">{reached}</span><span className="text-[10px] text-muted-foreground">reached</span></div>
            </div>
            <ul className="min-w-0 flex-1 space-y-1.5 text-xs">
              {types.map(([t, n], i) => (
                <li key={t} className="flex items-center gap-2">
                  <span className="size-2.5 shrink-0 rounded-sm" style={{ background: typeHue(i) }} />
                  <span className="min-w-0 flex-1 truncate" title={t}>{t}</span>
                  <span className="tabular-nums font-medium">{n}</span>
                  <span className="w-8 text-right tabular-nums text-muted-foreground">{Math.round((n / reached) * 100)}%</span>
                </li>
              ))}
            </ul>
          </div>
        ) : <p className="px-4 py-8 text-center text-sm text-muted-foreground">No reachouts logged {offset === 0 ? 'yet this week' : 'that week'}.</p>}
      </Card>
    </div>
  )
}

const SORTS = { fit: 'Best fit first', recent: 'Recently added', stale: 'Longest since last reachout', company: 'Company A to Z' } as const
const FIT_RANK = { High: 0, Medium: 1, Low: 2 }

export function ProspectsPage() {
  const a = useAdmin()
  const bank = useBanking()
  const tab = a.prospectTab, setTab = a.setProspectTab
  const unseenInquiries = useUnseenInquiries().length
  const newInquiries = a.inquiries.filter((i) => i.status === 'New').length
  const input = useRef<HTMLInputElement>(null)
  const [sheet, setSheet] = useState<Sheet | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [who, setWho] = useState('All')
  const [status, setStatus] = useState('Open')
  const [type, setType] = useState('All')
  const [fit, setFit] = useState('All')
  const [touched, setTouched] = useState('All')
  const [sort, setSort] = useState<keyof typeof SORTS>('fit')
  const [page, setPage] = useState(0)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [open, setOpen] = useState<string | null>(null)
  const [blocking, setBlocking] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [dqIds, setDqIds] = useState<string[] | null>(null)
  const [uploads, setUploads] = useState(false)

  // Search and the assignee filter apply to the banks too
  const scoped = useMemo(() => {
    const t = q.trim().toLowerCase()
    return a.prospects
      .filter((p) => who === 'All' || (who === 'Unassigned' ? !p.assignee : p.assignee === who))
      .filter((p) => !t || [p.name, p.company, p.email, p.market, p.type, p.source, p.assets.join(' ')].join(' ').toLowerCase().includes(t))
  }, [a.prospects, q, who])
  const banked = scoped.filter((p) => p.flag && p.status !== 'Not a fit')
  const rows = useMemo(() => {
    const list = scoped
      .filter((p) => !p.flag || p.status === 'Not a fit')
      .filter((p) => status === 'All' || (status === 'Open' ? p.status !== 'Won' && p.status !== 'Not a fit' : p.status === status))
      .filter((p) => type === 'All' || p.type === type)
      .filter((p) => fit === 'All' || p.fit === fit)
      .filter((p) => touched === 'All' || (touched === 'Never' ? !p.touches.length : p.touches.length > 0))
    const by = {
      fit: (x: Prospect, y: Prospect) => FIT_RANK[x.fit] - FIT_RANK[y.fit] || displayName(x).localeCompare(displayName(y)),
      recent: (x: Prospect, y: Prospect) => y.at.localeCompare(x.at) || displayName(x).localeCompare(displayName(y)),
      stale: (x: Prospect, y: Prospect) => (x.lastTouchAt ?? '').localeCompare(y.lastTouchAt ?? '') || FIT_RANK[x.fit] - FIT_RANK[y.fit],
      company: (x: Prospect, y: Prospect) => displayName(x).localeCompare(displayName(y)),
    }[sort]
    return list.sort(by)
  }, [scoped, status, type, fit, touched, sort])

  const pages = Math.max(1, Math.ceil(rows.length / PAGE))
  const current = Math.min(page, pages - 1)
  const shown = rows.slice(current * PAGE, current * PAGE + PAGE)
  const chosen = rows.filter((p) => picked.has(p.id)).map((p) => p.id)
  const allPicked = rows.length > 0 && chosen.length === rows.length
  const toggle = (id: string) => setPicked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
  const filter = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(0) }

  const weekStart = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toISOString() })()
  const touchesThisWeek = a.prospects.reduce((n, p) => n + p.touches.filter((t) => t.at >= weekStart).length, 0)
  const unassigned = a.prospects.filter((p) => !p.assignee).length

  const onFile = async (file?: File) => {
    if (!file) return
    setErr(null)
    if (/\.xls$/i.test(file.name)) return setErr('Older .xls files can\'t be read here. Save the sheet as .xlsx or .csv and upload it again.')
    try { setSheet(await readSheet(file)) } catch (e) { setErr(e instanceof Error && e.message.startsWith('That sheet') ? e.message : SHEET_ERROR) }
  }
  const convert = (p: Prospect) => {
    const id = a.addClient({ name: p.company || p.name, type: (CLIENT_TYPES as readonly string[]).includes(p.type) ? p.type : 'Private investor', status: 'Onboarding', contact: contactLine(p), email: p.email, phone: p.phone, lead: p.assignee ?? a.user, start: new Date().toISOString().slice(0, 10), tier: 1, executives: 0, feePaid: false, adSpend: 0, incentive: '', markets: p.market ? [p.market] : [], assets: p.assets, dataProvider: '', notes: `Converted from prospecting (${p.source}).` })
    void a.updateProspects([p.id], { status: 'Won' })
    a.openClient(id)
  }

  return (
    <>
      <PageHead title="Prospecting" desc="1Oak's pipeline of private capital: family offices, private investors, syndicates and funds. Upload a sheet, log every reachout, and convert the ones who commit into Partners.">
        {a.prospects.length > 0 && <Btn onClick={() => setUploads(true)}><History />Uploads</Btn>}
        <a href={TEMPLATE} download="1oak-prospect-template.csv" className="inline-flex h-9 items-center gap-2 rounded-md border px-4 text-sm font-medium transition-colors hover:bg-accent"><Download className="size-4" />Template</a>
        <Btn variant="primary" onClick={() => input.current?.click()}><Upload />Upload a sheet</Btn>
        <input ref={input} type="file" accept=".xlsx,.csv" className="sr-only" tabIndex={-1} aria-label="Upload a prospect sheet" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = '' }} />
      </PageHead>
      {err && <p role="alert" className="mb-4 rounded-lg border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-600 dark:text-red-300">{err}</p>}
      {a.prospectSync === 'error' && <p role="alert" className="mb-4 rounded-lg border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-600 dark:text-red-300">Prospects couldn't be loaded from the database, so nothing you add here will be saved. Check your connection and reload the page. If it keeps happening, the Firestore database or its rules may not be set up yet.</p>}

      <div className="mb-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Prospects" value={a.prospects.length.toLocaleString()} foot={`${a.prospects.filter((p) => p.fit === 'High').length} high fit`} sub={`${a.prospects.filter((p) => !p.touches.length).length} never contacted`} />
        <StatCard label="Unassigned" value={unassigned.toLocaleString()} up={unassigned === 0} foot={unassigned ? 'Waiting for an owner' : 'Every prospect has an owner'} sub="Select rows to assign in bulk" />
        <StatCard label="Reachouts this week" value={touchesThisWeek.toLocaleString()} foot={`${a.prospects.filter((p) => p.touches.length).length} prospects contacted so far`} sub="Calls, emails, website and LinkedIn" />
        <StatCard label="Meetings booked" value={String(a.prospects.filter((p) => p.status === 'Meeting booked').length)} foot={`${a.prospects.filter((p) => p.status === 'Won').length} won`} sub={`${a.blocks.filter((b) => b.date >= new Date().toISOString().slice(0, 10)).length} outreach blocks scheduled`} />
      </div>

      <WeekDashboard prospects={a.prospects} />

      <div role="tablist" aria-label="Prospecting" className="mb-5 flex gap-1 overflow-x-auto border-b">
        {([['list', `Prospects (${a.prospects.length.toLocaleString()})`], ['inquiries', `Website inquiries (${newInquiries})`], ['formd', `Form D filings (${openFormDCount(a.formD)})`], ['blocks', `Outreach blocks (${a.blocks.length})`], ['templates', 'Template bank']] as const).map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cn('-mb-px flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm transition-colors', tab === k ? 'border-primary font-medium text-primary' : 'border-transparent text-muted-foreground hover:text-foreground')}>
            {label}{k === 'inquiries' && unseenInquiries > 0 && <span className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-primary-foreground">{unseenInquiries} new</span>}
          </button>
        ))}
      </div>

      {tab === 'templates' ? <TemplateBank /> : tab === 'blocks' ? <BlocksList /> : tab === 'inquiries' ? <InquiriesList onOpenProspect={setOpen} /> : tab === 'formd' ? <FormDList onOpenProspect={setOpen} /> : (
        <>
          <Banks list={banked} onOpen={setOpen} />
          <h2 className="mb-3 text-base font-semibold">All other prospects</h2>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <div className="relative mr-auto">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input value={q} onChange={(e) => filter(setQ)(e.target.value)} placeholder="Search company, state, asset…" aria-label="Search prospects" className={cn(inputCls, 'w-64 pl-9')} />
            </div>
            <select aria-label="Filter by assignee" value={who} onChange={(e) => filter(setWho)(e.target.value)} className={cn(inputCls, 'w-auto')}><option value="All">Anyone</option><option>Unassigned</option>{STAFF_NAMES.map((s) => <option key={s}>{s}</option>)}</select>
            <select aria-label="Filter by type" value={type} onChange={(e) => filter(setType)(e.target.value)} className={cn(inputCls, 'w-auto')}><option value="All">All types</option>{PROSPECT_TYPES.map((s) => <option key={s}>{s}</option>)}</select>
            <select aria-label="Filter by fit" value={fit} onChange={(e) => filter(setFit)(e.target.value)} className={cn(inputCls, 'w-auto')}><option value="All">Any fit</option>{FITS.map((s) => <option key={s} value={s}>{s} fit</option>)}</select>
            <select aria-label="Filter by status" value={status} onChange={(e) => filter(setStatus)(e.target.value)} className={cn(inputCls, 'w-auto')}><option value="Open">Open (not won or disqualified)</option><option value="All">All statuses</option>{PROSPECT_STATUSES.map((s) => <option key={s} value={s}>{s === 'Not a fit' ? `Disqualified (${a.prospects.filter((p) => p.status === 'Not a fit').length})` : s}</option>)}</select>
            <select aria-label="Filter by reachouts" value={touched} onChange={(e) => filter(setTouched)(e.target.value)} className={cn(inputCls, 'w-auto')}><option value="All">Any reachouts</option><option value="Never">Never contacted</option><option value="Touched">Contacted</option></select>
            <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as keyof typeof SORTS)} className={cn(inputCls, 'w-auto')}>{Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          </div>

          {chosen.length > 0 && (
            <div className="mb-3 flex flex-wrap items-center gap-3 rounded-lg border border-primary/40 bg-primary/10 px-4 py-2.5 text-sm">
              <span className="font-medium">{chosen.length} selected</span>
              <select aria-label="Assign selected prospects to" value="" onChange={(e) => { if (!e.target.value) return; void a.updateProspects(chosen, { assignee: e.target.value === 'none' ? null : e.target.value }); setPicked(new Set()) }} className={cn(inputCls, 'h-8 w-auto text-[13px]')}>
                <option value="">Assign to…</option>{STAFF_NAMES.map((s) => <option key={s}>{s}</option>)}<option value="none">Unassign</option>
              </select>
              <Btn size="sm" variant="primary" onClick={() => setBlocking(true)}><CalendarPlus />Add to outreach block</Btn>
              {PROSPECT_FLAGS.map((f) => { const { label, Icon } = FLAG_META[f]; return <Btn key={f} size="sm" onClick={() => { bank.flag(chosen, f); setPicked(new Set()) }}><Icon />{label}</Btn> })}
              <Btn size="sm" onClick={() => setDqIds(chosen)}><Ban />Disqualify</Btn>
              <button onClick={() => setPicked(new Set())} className="text-xs text-muted-foreground hover:text-foreground">Clear selection</button>
              <Btn size="sm" variant="danger" className="ml-auto" onClick={() => setConfirmDelete(true)}><Trash2 />Delete</Btn>
            </div>
          )}

          {shown.length ? (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1160px] text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs text-muted-foreground">
                      <th className="w-10 pl-4"><input type="checkbox" aria-label={`Select all ${rows.length} prospects matching these filters`} title={`Select all ${rows.length} matching`} checked={allPicked} onChange={() => setPicked(allPicked ? new Set() : new Set(rows.map((p) => p.id)))} className="size-4 accent-[var(--primary)]" /></th>
                      <th className="px-3 py-2.5 font-medium">Prospect</th><th className="px-3 py-2.5 font-medium">Fit and focus</th><th className="px-3 py-2.5 font-medium">Contact</th><th className="px-3 py-2.5 font-medium"><span className="flex items-center gap-1.5">Reachouts<ChannelKey /></span></th><th className="px-3 py-2.5 font-medium">Status</th><th className="px-3 py-2.5 font-medium">Assigned to</th><th className="w-40"><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {shown.map((p) => {
                      const last = p.touches.reduce<Prospect['touches'][number] | null>((m, t) => (!m || t.at > m.at ? t : m), null)
                      const LastIcon = last ? KIND_META[last.kind]?.Icon : null
                      return (
                        <tr key={p.id} onClick={(e) => { if (!(e.target as HTMLElement).closest('button,a,select,input')) setOpen(p.id) }} className={cn('cursor-pointer hover:bg-accent/50', picked.has(p.id) ? 'bg-primary/[0.06]' : allChannelsReached(p) && 'bg-emerald-500/[0.06]')}>
                          <td className="pl-4"><input type="checkbox" aria-label={`Select ${displayName(p)}`} checked={picked.has(p.id)} onChange={() => toggle(p.id)} className="size-4 accent-[var(--primary)]" /></td>
                          <td className="max-w-64 px-3 py-3"><span className="flex items-center gap-1.5"><button onClick={() => setOpen(p.id)} className="block min-w-0 truncate text-left font-medium hover:text-primary">{displayName(p)}</button></span><span className="block truncate text-xs text-muted-foreground">{[contactLine(p), p.type || 'Type not set'].filter(Boolean).join(' · ')}</span></td>
                          <td className="px-3 py-3"><span className="flex items-center gap-1.5"><Badge tone={FIT_TONE[p.fit]}>{p.fit}</Badge>{p.market && <span className="text-xs font-medium">{p.market}</span>}</span><span className="mt-1 block max-w-48 truncate text-xs text-muted-foreground" title={p.assets.join(', ')}>{p.assets.join(', ') || 'Focus not confirmed'}</span></td>
                          <td className="max-w-56 px-3 py-3 text-xs">
                            {p.email ? <a href={`mailto:${p.email}`} className="block truncate hover:text-primary">{p.email}</a> : <span className="block text-muted-foreground">No email</span>}
                            {p.phone ? <a href={`tel:${p.phone.replace(/\D/g, '')}`} className="block text-muted-foreground hover:text-primary">{p.phone}</a> : p.website ? <a href={p.website} target="_blank" rel="noreferrer" className="block truncate text-muted-foreground hover:text-primary">{p.website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}</a> : null}
                          </td>
                          <td className="px-3 py-3 text-xs">{last && LastIcon ? <span className="flex items-center gap-1.5"><LastIcon className="size-3.5 text-primary" />{KIND_META[last.kind].short} · {ago(last.at)}</span> : <span className="text-muted-foreground">None yet</span>}{p.touches.length > 0 && <span className="block text-muted-foreground">{p.touches.length} total</span>}<ChannelBar p={p} className="mt-1.5" /></td>
                          <td className="px-3 py-3">
                            <span className="relative inline-flex">
                              <Badge tone={STATUS_TONE[p.status]} className="pr-5">{p.status}</Badge>
                              <select aria-label={`Status of ${displayName(p)}`} value={p.status} onChange={(e) => void a.updateProspects([p.id], { status: e.target.value as ProspectStatus })} className="absolute inset-0 cursor-pointer opacity-0">{PROSPECT_STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
                              <span aria-hidden className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 text-[9px] opacity-60">▾</span>
                            </span>
                            {p.status === 'Not a fit' && p.dqReason && <span className="mt-1 block max-w-40 truncate text-xs text-muted-foreground" title={p.dqReason}>{p.dqReason}</span>}
                          </td>
                          <td className="px-3 py-3">
                            <span className="flex items-center gap-2">
                              {p.assignee ? <Avatar name={p.assignee} /> : <span className="size-7 shrink-0 rounded-full border border-dashed" aria-hidden />}
                              <select aria-label={`Assign ${displayName(p)} to`} value={p.assignee ?? ''} onChange={(e) => void a.updateProspects([p.id], { assignee: e.target.value || null })} className={cn(inputCls, 'h-8 w-32 text-[13px]', !p.assignee && 'text-muted-foreground')}><option value="">Unassigned</option>{STAFF_NAMES.map((s) => <option key={s}>{s}</option>)}</select>
                            </span>
                          </td>
                          <td className="whitespace-nowrap pr-3 text-right">
                            {p.status === 'Not a fit' ? (
                              <Btn variant="ghost" size="sm" onClick={() => bank.restore(p)} title={p.dqReason ? `Disqualified: ${p.dqReason}` : 'Disqualified'}><RotateCcw />Restore</Btn>
                            ) : (
                              <>
                                {PROSPECT_FLAGS.map((f: ProspectFlag) => { const { label, Icon, tone } = FLAG_META[f]; return <Btn key={f} variant="ghost" size="icon" onClick={() => bank.flag([p.id], f)} aria-label={`Move ${displayName(p)} to ${label}`} title={label}><Icon className={cn('opacity-60 hover:opacity-100', tone)} /></Btn> })}
                                <Btn variant="ghost" size="icon" onClick={() => setDqIds([p.id])} aria-label={`Disqualify ${displayName(p)}`} title="Disqualify"><Ban /></Btn>
                                {p.status !== 'Won' && <Btn variant="ghost" size="icon" onClick={() => convert(p)} aria-label={`Convert ${displayName(p)} to a partner`} title="Convert to a partner"><UserPlus /></Btn>}
                              </>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 text-sm text-muted-foreground">
                <span>Showing {current * PAGE + 1} to {Math.min(rows.length, current * PAGE + PAGE)} of {rows.length.toLocaleString()}</span>
                <span className="flex items-center gap-2">
                  <Btn size="icon" disabled={current === 0} onClick={() => setPage(current - 1)} aria-label="Previous page"><ChevronLeft /></Btn>
                  Page {current + 1} of {pages}
                  <Btn size="icon" disabled={current >= pages - 1} onClick={() => setPage(current + 1)} aria-label="Next page"><ChevronRight /></Btn>
                </span>
              </div>
            </Card>
          ) : <Empty>{a.prospectSync === 'loading' ? 'Loading prospects…' : a.prospects.length ? 'No other prospects match these filters.' : 'No prospects yet. Upload an Excel or CSV sheet to create them.'}</Empty>}
        </>
      )}

      {sheet && <ImportModal sheet={sheet} onClose={() => setSheet(null)} />}
      {open && <ProspectRecord id={open} onClose={() => setOpen(null)} />}
      {blocking && <NewBlockModal prospectIds={chosen} onClose={() => setBlocking(false)} onDone={() => setPicked(new Set())} />}
      {uploads && <UploadsModal onClose={() => setUploads(false)} />}
      {dqIds && <DqModal ids={dqIds} onClose={() => setDqIds(null)} onDone={() => setPicked(new Set())} />}
      {confirmDelete && (
        <Modal title={`Delete ${chosen.length} prospect${chosen.length === 1 ? '' : 's'}?`} onClose={() => setConfirmDelete(false)}>
          <p className="text-sm text-muted-foreground">They and their reachout history are removed for the whole team. This can't be undone.</p>
          <div className="mt-5 flex justify-end gap-2"><Btn onClick={() => setConfirmDelete(false)}>Keep them</Btn><Btn variant="danger" onClick={() => { void a.removeProspects(chosen); setPicked(new Set()); setConfirmDelete(false) }}>Delete {chosen.length}</Btn></div>
        </Modal>
      )}
    </>
  )
}
