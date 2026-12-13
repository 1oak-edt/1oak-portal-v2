import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Bell, Briefcase, CalendarDays, Building2, CheckSquare, Eye, Handshake, Inbox, KanbanSquare, Landmark, LogOut, Network, PanelLeft, Plus, Search, Target, Users, XCircle } from 'lucide-react'
import mark from './assets/1oak-mark-light.png'
import { cn } from '@/lib/utils'
import { ThemeToggle } from '@/lib/theme'
import { AFFILIATE_TYPES, ASSET_CLASSES, DEAL_SOURCES, LOAN_TYPES, TEAM, TEAM_NAMES, fmtUsd, isoDay, timeAgo, titleOf, type Deal } from './data/model'
import { useStore, type View } from './store'
import { Avatar, Badge, Btn, Modal, inputCls, labelCls } from './ui'

// ---------------------------------------------------------------- brand
export function Logo({ className }: { className?: string }) {
  // The mark is taller than wide; it sits optically centred in the square with equal margin all round
  return (
    <span className={cn('inline-flex aspect-square shrink-0 items-center justify-center rounded-[10px] bg-[#232c17] ring-1 ring-inset ring-white/10', className)}>
      <img src={mark} alt="" className="h-[60%] w-auto object-contain" />
    </span>
  )
}
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-baseline gap-[0.4em] whitespace-nowrap leading-none', className)}>
      <span className="font-serif text-[1.5em] leading-none tracking-tight">1Oak</span>
      <span className="font-sans text-[0.7em] font-semibold uppercase leading-none tracking-[0.22em] text-primary">Portal</span>
    </span>
  )
}

// Logo, wordmark and a small caption, as the sidebar and portal headers show them
export function BrandBlock({ caption, collapsed }: { caption: string; collapsed?: boolean }) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      <Logo className="size-9" />
      <span className={cn('flex min-w-0 flex-col justify-center gap-1', collapsed && 'lg:hidden')}>
        <Wordmark className="text-[14px]" />
        <span className="truncate font-mono text-[10px] uppercase leading-none tracking-[0.14em] text-muted-foreground">{caption}</span>
      </span>
    </span>
  )
}

// ---------------------------------------------------------------- sign-in: pick an access type (demo)
export function AccessScreen() {
  const s = useStore()
  const [kind, setKind] = useState<'user' | 'partner' | 'client' | 'affiliate'>('user')
  const tabs = [
    { k: 'user' as const, label: 'User', icon: Users, desc: '1Oak team. The nexus: every deal, partner, client and affiliate.' },
    { k: 'partner' as const, label: 'Partner', icon: Handshake, desc: 'Capital partners. Their opportunity stream and a mirror of their accounting.' },
    { k: 'client' as const, label: 'Client', icon: Building2, desc: 'Borrowers. Their loans, payments, draws and documents.' },
    { k: 'affiliate' as const, label: 'Affiliate', icon: Network, desc: 'CRE brokers, CLO brokers and lending institutions. Submit deal packages and track them to funding.' },
  ]
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <div className="dark relative hidden overflow-hidden bg-[#191f10] lg:block">
        <div aria-hidden className="absolute -left-24 top-1/3 size-[520px] rounded-full bg-primary/15 blur-[120px]" />
        <div aria-hidden className="absolute inset-0 opacity-[0.07]" style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, #fafaf8 1px, transparent 0)', backgroundSize: '22px 22px' }} />
        <div className="relative flex h-full flex-col justify-between p-10">
          <span className="flex items-center gap-3.5"><Logo className="size-11" /><Wordmark className="text-[20px]" /></span>
          <div>
            <p className="eyebrow mb-4">1Oak Capital · Portal v2</p>
            <p className="max-w-lg text-4xl font-medium leading-[1.08] tracking-[-0.03em]">One record behind every loan, <span className="serif-accent">every partner</span>, and every borrower.</p>
            <p className="mt-4 max-w-md text-foreground/70">The team works the pipeline. Partners see the opportunities we share and their own statements. Clients see their loans. Affiliates send us deals. Same data, four views.</p>
          </div>
          <p className="font-mono text-xs text-foreground/50">Demo environment · fictional data · changes reset on reload</p>
        </div>
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="relative w-full max-w-md pt-12 lg:pt-0">
          <ThemeToggle className="absolute right-0 top-0" />
          <span className="absolute left-0 top-0 flex items-center gap-2.5 lg:hidden"><Logo className="size-8" /><Wordmark className="text-[14px]" /></span>
          <h1 className="text-2xl font-semibold tracking-tight">Sign in to the demo</h1>
          <p className="mt-1 text-sm text-muted-foreground">Choose an access type, then who to sign in as. No password in the demo.</p>
          <div role="tablist" aria-label="Access type" className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {tabs.map(({ k, label, icon: Icon }) => (
              <button key={k} role="tab" aria-selected={kind === k} onClick={() => setKind(k)} className={cn('flex flex-col items-center gap-1.5 rounded-lg border px-3 py-3 text-sm font-medium transition-colors', kind === k ? 'border-primary bg-primary/10 text-primary' : 'text-muted-foreground hover:border-primary/40 hover:text-foreground')}>
                <Icon className="size-5" />{label}
              </button>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">{tabs.find((t) => t.k === kind)!.desc}</p>
          <ul className="mt-4 grid max-h-[46dvh] gap-1.5 overflow-y-auto pr-1">
            {kind === 'user' && TEAM.map((t) => (
              <li key={t.name}><button onClick={() => s.signIn({ kind: 'user', name: t.name })} className="flex w-full items-center gap-3 rounded-lg border bg-card px-3 py-2.5 text-left transition-colors hover:border-primary/60"><Avatar name={t.name} className="size-9 text-xs" /><span className="min-w-0 flex-1"><span className="block text-sm font-medium">{t.name}</span><span className="block text-xs text-muted-foreground">{t.title}</span></span></button></li>
            ))}
            {kind === 'partner' && s.partners.map((p) => (
              <li key={p.id}><button onClick={() => s.signIn({ kind: 'partner', id: p.id })} className="flex w-full items-center gap-3 rounded-lg border bg-card px-3 py-2.5 text-left transition-colors hover:border-primary/60"><Avatar name={p.name} className="size-9 text-xs" /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{p.name}</span><span className="block truncate text-xs text-muted-foreground">{p.contact} · {p.type}</span></span><Badge tone={p.status === 'Active' ? 'green' : 'gold'}>{p.status}</Badge></button></li>
            ))}
            {kind === 'client' && s.clients.map((c) => (
              <li key={c.id}><button onClick={() => s.signIn({ kind: 'client', id: c.id })} className="flex w-full items-center gap-3 rounded-lg border bg-card px-3 py-2.5 text-left transition-colors hover:border-primary/60"><Avatar name={c.name} className="size-9 text-xs" /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{c.name}</span><span className="block truncate text-xs text-muted-foreground">{c.contact} · {c.city}, {c.state}</span></span><span className="text-xs text-muted-foreground">{s.loans.filter((l) => l.client_id === c.id).length} loan{s.loans.filter((l) => l.client_id === c.id).length === 1 ? '' : 's'}</span></button></li>
            ))}
            {kind === 'affiliate' && AFFILIATE_TYPES.flatMap((t) => [
              <li key={t} className="px-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground first:pt-0">{t}s</li>,
              ...s.affiliates.filter((a) => a.type === t).map((a) => (
                <li key={a.id}><button onClick={() => s.signIn({ kind: 'affiliate', id: a.id })} className="flex w-full items-center gap-3 rounded-lg border bg-card px-3 py-2.5 text-left transition-colors hover:border-primary/60"><Avatar name={a.company} className="size-9 text-xs" /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{a.company}</span><span className="block truncate text-xs text-muted-foreground">{a.contact} · {a.city}, {a.state}</span></span>{(() => { const n = s.submissions.filter((x) => x.affiliate_id === a.id).length; return n ? <span className="text-xs text-muted-foreground">{n} package{n === 1 ? '' : 's'}</span> : null })()}</button></li>
              )),
            ])}
          </ul>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- internal sidebar
const NAV: { group: string; items: { key: View; label: string; icon: typeof Inbox }[] }[] = [
  { group: 'Origination', items: [
    { key: 'overview', label: 'Overview', icon: KanbanSquare },
    { key: 'calendar', label: 'Calendar', icon: CalendarDays },
    { key: 'npl', label: 'NPL Pipeline', icon: Landmark },
    { key: 'inbox', label: 'Leads inbox', icon: Inbox },
  ] },
  { group: 'Capital', items: [
    { key: 'prospecting', label: 'Prospecting', icon: Target },
    { key: 'partners', label: 'Partners', icon: Handshake },
  ] },
  { group: 'Relationships', items: [
    { key: 'clients', label: 'Clients', icon: Briefcase },
    { key: 'affiliates', label: 'Affiliates', icon: Network },
  ] },
  { group: 'Workspace', items: [
    { key: 'tasks', label: 'Tasks', icon: CheckSquare },
    { key: 'lost', label: 'Disqualified & lost', icon: XCircle },
  ] },
]

export function Sidebar({ collapsed, mobileOpen, onNavigate }: { collapsed: boolean; mobileOpen: boolean; onNavigate: () => void }) {
  const s = useStore()
  const counts: Partial<Record<View, number>> = {
    inbox: s.inbox.filter((i) => i.status === 'New').length,
    tasks: s.tasks.filter((t) => t.status === 'Open' && t.assignee === s.user).length,
    // Deliverables on my calendar due today or late
    calendar: s.events.filter((e) => !e.done && e.assignees.includes(s.user) && (e.kind === 'Deliverable' || e.kind === 'Deadline') && e.date <= isoDay(0)).length,
    lost: s.deals.filter((d) => d.stage === 'Disqualified' || d.stage === 'Lost').length,
    clients: s.loans.filter((l) => l.status === 'Escrow').length,
    partners: s.participations.filter((p) => p.status === 'Indicated').length,
  }
  return (
    <aside className={cn('fixed inset-y-0 left-0 z-50 flex flex-col border-r bg-card transition-[width,transform] duration-300 lg:sticky lg:top-0 lg:h-dvh lg:translate-x-0', collapsed ? 'lg:w-[68px]' : 'lg:w-64', mobileOpen ? 'w-64 translate-x-0' : 'w-64 -translate-x-full')}>
      <div className={cn('flex h-14 shrink-0 items-center border-b px-4', collapsed && 'lg:justify-center lg:px-0')}>
        <BrandBlock caption="Team workspace" collapsed={collapsed} />
      </div>
      <nav aria-label="Portal" className="flex-1 overflow-y-auto p-3">
        {NAV.map((g) => (
          <div key={g.group} className="mb-4">
            <p className={cn('mb-1.5 px-2 text-xs font-medium text-muted-foreground', collapsed && 'lg:sr-only')}>{g.group}</p>
            <ul className="grid gap-0.5">
              {g.items.map(({ key, label, icon: Icon }) => {
                const active = s.view === key
                const n = counts[key]
                return (
                  <li key={key}>
                    <button onClick={() => { s.setView(key); onNavigate() }} aria-current={active ? 'page' : undefined} title={label} className={cn('flex h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-sm transition-colors', active ? 'bg-primary/15 font-medium text-primary' : 'text-foreground/75 hover:bg-accent hover:text-foreground')}>
                      <Icon className="size-4 shrink-0" />
                      <span className={cn('truncate', collapsed && 'lg:hidden')}>{label}</span>
                      {!!n && <span className={cn('ml-auto rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums', key === 'inbox' || key === 'partners' || key === 'calendar' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground', collapsed && 'lg:hidden')}>{n}</span>}
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
        <div className={cn('rounded-lg border bg-gradient-to-b from-primary/10 to-transparent p-3', collapsed && 'lg:hidden')}>
          <p className="flex items-center gap-1.5 text-sm font-medium"><Eye className="size-4 text-primary" />Portals</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">Open any partner or client profile and use "View their portal" to see exactly what they see.</p>
        </div>
      </nav>
      <div className="flex items-center gap-2.5 border-t p-3">
        <Avatar name={s.user} className="size-8 text-xs" />
        <div className={cn('min-w-0 flex-1 leading-tight', collapsed && 'lg:hidden')}><p className="truncate text-sm font-medium">{s.user}</p><p className="truncate text-xs text-muted-foreground">{titleOf(s.user)}</p></div>
        <Btn variant="ghost" size="icon" onClick={s.signOut} aria-label="Sign out" title="Sign out" className={cn(collapsed && 'lg:hidden')}><LogOut /></Btn>
      </div>
    </aside>
  )
}

// ---------------------------------------------------------------- top bar
const TITLES: Record<View, string> = { overview: 'Overview', calendar: 'Calendar', npl: 'NPL Pipeline', inbox: 'Leads inbox', lost: 'Disqualified & lost', tasks: 'Tasks', prospecting: 'Prospecting', partners: 'Partners', affiliates: 'Affiliates', clients: 'Clients' }

function SearchBox() {
  const s = useStore()
  const [q, setQ] = useState('')
  const [focus, setFocus] = useState(false)
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); ref.current?.focus() } }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [])
  const hits = useMemo(() => {
    const t = q.trim().toLowerCase()
    if (!t) return []
    const deals = s.deals.filter((d) => [d.property, d.borrower, d.city, d.state, d.asset_class].join(' ').toLowerCase().includes(t)).slice(0, 5).map((d) => ({ key: d.id, title: d.property, sub: `${d.borrower} · ${d.city}, ${d.state}`, tag: d.stage, go: () => s.openDeal(d.id) }))
    const partners = s.partners.filter((p) => [p.name, p.contact].join(' ').toLowerCase().includes(t)).slice(0, 3).map((p) => ({ key: p.id, title: p.name, sub: p.contact, tag: 'Partner', go: () => s.openPartner(p.id) }))
    const clients = s.clients.filter((c) => [c.name, c.contact].join(' ').toLowerCase().includes(t)).slice(0, 3).map((c) => ({ key: c.id, title: c.name, sub: c.contact, tag: 'Client', go: () => s.openClient(c.id) }))
    return [...deals, ...partners, ...clients]
  }, [q, s])
  return (
    <div className="relative hidden w-full max-w-sm md:block">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <input ref={ref} value={q} onChange={(e) => setQ(e.target.value)} onFocus={() => setFocus(true)} onBlur={() => window.setTimeout(() => setFocus(false), 150)} placeholder="Search deals, partners, clients" aria-label="Search" className={cn(inputCls, 'pl-9 pr-14')} />
      <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border bg-muted px-1.5 font-mono text-[10px] text-muted-foreground">Ctrl K</kbd>
      {focus && q.trim() && (
        <div className="absolute inset-x-0 top-11 z-50 overflow-hidden rounded-lg border bg-popover shadow-2xl">
          {hits.length ? hits.map((h) => (
            <button key={h.key} onMouseDown={() => { h.go(); setQ('') }} className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm hover:bg-accent">
              <span className="min-w-0"><span className="block truncate font-medium">{h.title}</span><span className="block truncate text-xs text-muted-foreground">{h.sub}</span></span>
              <Badge tone="outline">{h.tag}</Badge>
            </button>
          )) : <p className="px-3 py-4 text-sm text-muted-foreground">Nothing matches "{q}".</p>}
        </div>
      )}
    </div>
  )
}

function AlertsBell() {
  const s = useStore()
  const [open, setOpen] = useState(false)
  const unread = s.alerts.filter((a) => !a.read).length
  return (
    <div className="relative">
      <Btn variant="outline" size="icon" onClick={() => setOpen(!open)} aria-label={`Alerts, ${unread} unread`} aria-expanded={open}>
        <Bell />
        {unread > 0 && <span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">{unread}</span>}
      </Btn>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-11 z-50 w-80 overflow-hidden rounded-lg border bg-popover shadow-2xl">
            <div className="flex items-center justify-between border-b px-4 py-3"><p className="text-sm font-semibold">Alerts</p><button onClick={s.readAllAlerts} className="text-xs text-primary hover:underline">Mark all read</button></div>
            <ul className="max-h-80 overflow-y-auto">
              {s.alerts.map((a) => (
                <li key={a.id}>
                  <button onClick={() => { s.readAlert(a.id); if (a.deal_id) s.openDeal(a.deal_id, 'capital'); else s.setView('inbox'); setOpen(false) }} className="flex w-full gap-3 px-4 py-3 text-left hover:bg-accent">
                    <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', a.read ? 'bg-transparent' : 'bg-primary')} />
                    <span className="min-w-0"><span className="block text-sm leading-snug">{a.message}</span><span className="text-xs text-muted-foreground">{a.by} · {timeAgo(a.at)}</span></span>
                  </button>
                </li>
              ))}
              {s.alerts.length === 0 && <li className="px-4 py-6 text-center text-sm text-muted-foreground">No alerts.</li>}
            </ul>
          </div>
        </>
      )}
    </div>
  )
}

export function Topbar({ onToggleSidebar, onNewDeal }: { onToggleSidebar: () => void; onNewDeal: () => void }) {
  const s = useStore()
  const sub = s.view === 'partners' && s.partnerId ? s.partners.find((p) => p.id === s.partnerId)?.name : s.view === 'clients' && s.clientId ? s.clients.find((c) => c.id === s.clientId)?.name : null
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-background/80 px-4 backdrop-blur-xl lg:px-6">
      <Btn variant="ghost" size="icon" onClick={onToggleSidebar} aria-label="Toggle sidebar"><PanelLeft /></Btn>
      <div className="hidden h-5 w-px bg-border sm:block" />
      <p className="hidden min-w-0 truncate text-sm sm:block"><span className="text-muted-foreground">1Oak / </span><span className={cn(sub ? 'text-muted-foreground' : 'font-medium')}>{TITLES[s.view]}</span>{sub && <span className="font-medium"> / {sub}</span>}</p>
      <div className="ml-auto flex flex-1 items-center justify-end gap-2.5">
        <SearchBox />
        <Badge tone="gold" className="hidden xl:inline-flex">Demo data</Badge>
        <ThemeToggle className="rounded-md" />
        <AlertsBell />
        <Btn variant="primary" onClick={onNewDeal}><Plus /><span className="hidden sm:inline">New deal</span></Btn>
      </div>
    </header>
  )
}

// ---------------------------------------------------------------- dialogs
export const num = (v: string) => Number(v.replace(/[^0-9.]/g, '')) || 0

export function NewDealModal({ onClose, seed, onCreated }: { onClose: () => void; seed?: Partial<Deal>; onCreated?: (d: Deal) => void }) {
  const s = useStore()
  const [err, setErr] = useState<string | null>(null)
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const v = (k: string) => String(f.get(k) ?? '').trim()
    if (!v('borrower')) return setErr('Enter the borrower or sponsor.')
    if (!v('property')) return setErr('Enter the property address.')
    const affiliate_id = v('affiliate') || null
    const deal = s.addDeal({
      borrower: v('borrower'), contact_name: v('contact'), contact_email: v('email'), contact_phone: v('phone'), property: v('property'), city: v('city'), state: v('state').toUpperCase().slice(0, 2),
      asset_class: v('asset'), loan_type: v('type'), loan_amount: num(v('amount')), purchase_price: v('price') ? num(v('price')) : null, value: num(v('value')) || num(v('price')),
      source: affiliate_id ? 'Affiliate' : v('source'), affiliate_id, assigned_to: v('assigned'), summary: v('notes'), client_id: seed?.client_id ?? null,
    })
    onCreated?.(deal)
    onClose()
    s.openDeal(deal.id)
  }
  const sel = (name: string, label: string, opts: readonly string[], def?: string) => (
    <div><label htmlFor={`nd-${name}`} className={labelCls}>{label}</label><select id={`nd-${name}`} name={name} defaultValue={def} className={inputCls}>{opts.map((o) => <option key={o}>{o}</option>)}</select></div>
  )
  const inp = (name: string, label: string, ph = '', def = '') => (
    <div><label htmlFor={`nd-${name}`} className={labelCls}>{label}</label><input id={`nd-${name}`} name={name} placeholder={ph} defaultValue={def} className={inputCls} /></div>
  )
  return (
    <Modal title="New deal" onClose={onClose} wide>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
        {inp('borrower', 'Borrower / sponsor', 'e.g. Copperline Apartments LLC', seed?.borrower)}
        {inp('contact', 'Contact name', '', seed?.contact_name)}
        {inp('email', 'Contact email', '', seed?.contact_email)}
        {inp('phone', 'Contact phone', '', seed?.contact_phone)}
        <div className="sm:col-span-2">{inp('property', 'Property address', 'e.g. 2210 W Baseline Rd', seed?.property)}</div>
        <div className="grid grid-cols-[1fr_72px] gap-3">{inp('city', 'City', '', seed?.city)}{inp('state', 'State', 'AZ', seed?.state)}</div>
        {sel('asset', 'Asset class', ASSET_CLASSES, seed?.asset_class)}
        {sel('type', 'Loan type', LOAN_TYPES, seed?.loan_type)}
        {inp('amount', 'Loan amount', '$', seed?.loan_amount ? String(seed.loan_amount) : '')}
        {inp('price', 'Purchase price', '$', seed?.purchase_price ? String(seed.purchase_price) : '')}
        {inp('value', 'As-is value', '$', seed?.value ? String(seed.value) : '')}
        {sel('source', 'Source', DEAL_SOURCES, seed?.source)}
        <div><label htmlFor="nd-affiliate" className={labelCls}>Referring affiliate</label><select id="nd-affiliate" name="affiliate" defaultValue={seed?.affiliate_id ?? ''} className={inputCls}><option value="">None</option>{s.affiliates.map((a) => <option key={a.id} value={a.id}>{a.company} ({a.type})</option>)}</select></div>
        {sel('assigned', 'Assigned to', TEAM_NAMES, s.user)}
        <div className="sm:col-span-2"><label htmlFor="nd-notes" className={labelCls}>Notes</label><textarea id="nd-notes" name="notes" rows={3} defaultValue={seed?.summary} className={cn(inputCls, 'h-auto py-2')} /></div>
        {err && <p role="alert" className="text-sm text-red-600 dark:text-red-300 sm:col-span-2">{err}</p>}
        <div className="flex justify-end gap-2 sm:col-span-2"><Btn onClick={onClose}>Cancel</Btn><Btn type="submit" variant="primary">Create deal</Btn></div>
      </form>
    </Modal>
  )
}

export function ReasonDialog({ deal, kind, onClose }: { deal: Deal; kind: 'Disqualified' | 'Lost'; onClose: () => void }) {
  const s = useStore()
  const [reason, setReason] = useState('')
  const presets = kind === 'Disqualified' ? ['LTV too high', 'Outside our lending box', 'Sponsor experience', 'Title or legal issue'] : ['Borrower took a bank quote', 'Price on rate', 'Deal fell apart', 'Went unresponsive']
  return (
    <Modal title={kind === 'Disqualified' ? 'Disqualify deal' : 'Mark deal lost'} onClose={onClose}>
      <p className="text-sm text-muted-foreground">{deal.property} · {fmtUsd(deal.loan_amount)}</p>
      <div className="mt-4 flex flex-wrap gap-2">{presets.map((p) => <button key={p} onClick={() => setReason(p)} className={cn('rounded-full border px-3 py-1 text-xs transition-colors', reason === p ? 'border-primary text-primary' : 'text-muted-foreground hover:text-foreground')}>{p}</button>)}</div>
      <label htmlFor="reason" className={cn(labelCls, 'mt-4')}>Reason</label>
      <textarea id="reason" value={reason} onChange={(e) => setReason(e.target.value)} rows={3} className={cn(inputCls, 'h-auto py-2')} />
      <div className="mt-4 flex justify-end gap-2">
        <Btn onClick={onClose}>Cancel</Btn>
        <Btn variant="danger" disabled={!reason.trim()} onClick={() => { s.changeStage(deal.id, kind, reason.trim()); onClose() }}>{kind === 'Disqualified' ? 'Disqualify' : 'Mark lost'}</Btn>
      </div>
    </Modal>
  )
}

export function Toast() {
  const { toast } = useStore()
  if (!toast) return null
  return <div role="status" className="fixed bottom-5 left-1/2 z-[300] max-w-[92vw] -translate-x-1/2 rounded-full border bg-popover px-4 py-2 text-center text-sm shadow-2xl">{toast}</div>
}

// A row of label / value pairs
export function Facts({ rows, cols = 3 }: { rows: [string, ReactNode][]; cols?: 2 | 3 | 4 }) {
  return (
    <dl className={cn('grid gap-x-6 gap-y-4 sm:grid-cols-2', cols === 3 && 'lg:grid-cols-3', cols === 4 && 'lg:grid-cols-4')}>
      {rows.map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-xs text-muted-foreground">{k}</dt><dd className="mt-0.5 truncate text-sm font-medium">{v}</dd></div>)}
    </dl>
  )
}

// Banner shown when a team member is previewing a partner's or client's portal
export function PreviewBanner({ who, onExit }: { who: string; onExit: () => void }) {
  return (
    <div className="sticky top-0 z-40 flex items-center justify-center gap-3 bg-[#232c17] px-4 py-2 text-xs text-[#fafaf8]">
      <Eye className="size-3.5 text-primary" />
      <span>Previewing <span className="font-semibold">{who}</span>'s portal as they see it.</span>
      <button onClick={onExit} className="rounded-full border border-white/20 px-2.5 py-0.5 font-medium hover:bg-white/10">Back to the team workspace</button>
    </div>
  )
}
