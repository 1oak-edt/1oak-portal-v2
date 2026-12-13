// Website inquiries (the invest-with-1Oak form) and the team's notifications about them.
// Each inquiry tracks who has seen it, so every staff member gets their own unread count.
import { useEffect, useState } from 'react'
import { Archive, Bell, BellRing, Check, ExternalLink, Mail, Phone, RotateCcw, Trash2, UserPlus } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge, Btn, Card, Empty } from '@/ui'
import type { Inquiry, InquiryStatus } from './data'
import { ago } from './outreach'
import { useAdmin } from './store'

const when = (iso: string) => new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
const STATUS_TONE: Record<InquiryStatus, 'gold' | 'green' | 'muted'> = { New: 'gold', Added: 'green', Archived: 'muted' }

export function useUnseenInquiries() {
  const a = useAdmin()
  return a.inquiries.filter((i) => i.status === 'New' && !i.seenBy.includes(a.user))
}

export function InquiriesList({ onOpenProspect }: { onOpenProspect: (id: string) => void }) {
  const a = useAdmin()
  const [show, setShow] = useState<'open' | 'all'>('open')
  const [confirming, setConfirming] = useState<string | null>(null)
  const list = a.inquiries.filter((i) => show === 'all' || i.status === 'New')
  // Opening this tab counts as seeing what's on it
  const unseen = list.filter((i) => !i.seenBy.includes(a.user)).map((i) => i.id).join()
  useEffect(() => { if (unseen) void a.markInquiriesSeen(unseen.split(',')) }, [unseen]) // eslint-disable-line react-hooks/exhaustive-deps
  const add = async (i: Inquiry) => {
    const id = await a.addInquiryAsProspect(i)
    if (id) a.notify(`${i.firm} added to Prospects, in the Shown interest bank`)
  }
  if (a.inquirySync === 'error') return (
    <p role="alert" className="rounded-lg border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-600 dark:text-red-300">Website inquiries couldn't be loaded. If this is new, the Firestore rules need the "inbound" section added (see the setup notes). Otherwise check your connection and reload.</p>
  )
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <p className="mr-auto text-sm text-muted-foreground">"Invest with 1Oak" requests from the website.</p>
        <select aria-label="Which inquiries" value={show} onChange={(e) => setShow(e.target.value as typeof show)} className="h-9 rounded-md border border-input bg-background px-3 text-sm">
          <option value="open">New ({a.inquiries.filter((i) => i.status === 'New').length})</option>
          <option value="all">All ({a.inquiries.length})</option>
        </select>
      </div>
      {list.length ? (
        <div className="grid gap-3 lg:grid-cols-2">
          {list.map((i) => (
            <Card key={i.id} className="p-4">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-medium">{i.firm}<Badge tone={STATUS_TONE[i.status]}>{i.status === 'Added' ? 'In Prospects' : i.status}</Badge></p>
                  <p className="text-sm text-muted-foreground">{i.firstName} · {when(i.at)} ({ago(i.at)})</p>
                </div>
              </div>
              {i.markets && <p className="mt-3 rounded-md bg-muted px-3 py-2 text-sm"><span className="text-muted-foreground">Markets and buy box: </span>{i.markets}</p>}
              <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
                <a href={`mailto:${i.email}?subject=${encodeURIComponent('Investing with 1Oak')}`} className="inline-flex items-center gap-1.5 rounded-md border px-2 py-1 hover:border-primary hover:text-primary"><Mail className="size-3.5" />{i.email}</a>
                {i.phone && <a href={`tel:${i.phone.replace(/\D/g, '')}`} className="inline-flex items-center gap-1.5 rounded-md border px-2 py-1 hover:border-primary hover:text-primary"><Phone className="size-3.5" />{i.phone}</a>}
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-3">
                {i.status === 'New' && <Btn size="sm" variant="primary" onClick={() => void add(i)}><UserPlus />Add to prospects</Btn>}
                {i.status === 'Added' && i.prospectId && <Btn size="sm" onClick={() => onOpenProspect(i.prospectId!)}><ExternalLink />Open prospect</Btn>}
                {i.status === 'New' && <Btn size="sm" variant="ghost" onClick={() => void a.setInquiryStatus(i.id, 'Archived')}><Archive />Archive</Btn>}
                {i.status === 'Archived' && <Btn size="sm" variant="ghost" onClick={() => void a.setInquiryStatus(i.id, 'New')}><RotateCcw />Reopen</Btn>}
                <span className="ml-auto">
                  {confirming === i.id
                    ? <span className="flex items-center gap-2 text-sm">Delete?<Btn size="sm" variant="danger" onClick={() => { void a.removeInquiry(i.id); setConfirming(null) }}>Delete</Btn><Btn size="sm" onClick={() => setConfirming(null)}>Keep</Btn></span>
                    : <Btn size="icon" variant="ghost" onClick={() => setConfirming(i.id)} aria-label={`Delete the inquiry from ${i.firm}`}><Trash2 /></Btn>}
                </span>
              </div>
            </Card>
          ))}
        </div>
      ) : <Empty>{a.inquirySync === 'loading' ? 'Loading inquiries…' : show === 'open' ? 'No new website inquiries.' : 'No website inquiries yet.'}</Empty>}
    </>
  )
}

// The bell in the Team admin top bar: every staff member is notified of each new website inquiry
export function NotificationsBell() {
  const a = useAdmin()
  const [open, setOpen] = useState(false)
  const unseenInquiries = useUnseenInquiries()
  const unseen = unseenInquiries
  // newest first
  const recent = [
    ...a.inquiries.filter((i) => i.status !== 'Archived').map((i) => ({ kind: 'inquiry' as const, id: i.id, at: i.at, isNew: i.status === 'New' && !i.seenBy.includes(a.user), title: 'Website inquiry', body: `from ${i.firstName} at ${i.firm}`, sub: i.markets || 'No buy box given', fit: false })),
  ].sort((x, y) => y.at.localeCompare(x.at)).slice(0, 10)
  const [perm, setPerm] = useState(() => ('Notification' in window ? Notification.permission : 'unsupported'))
  // Unread count in the browser tab title
  useEffect(() => {
    const base = '1Oak Portal'
    document.title = unseen.length ? `(${unseen.length}) ${base}` : base
  }, [unseen.length])
  const go = (_kind?: string) => { setOpen(false); a.openInquiries() }
  return (
    <div className="relative">
      <Btn variant="outline" size="icon" onClick={() => setOpen(!open)} aria-label={`Notifications, ${unseen.length} new`} aria-expanded={open}>
        {unseen.length ? <BellRing /> : <Bell />}
        {unseen.length > 0 && <span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">{unseen.length > 9 ? '9+' : unseen.length}</span>}
      </Btn>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-11 z-50 w-[22rem] max-w-[calc(100vw-2rem)] overflow-hidden rounded-lg border bg-popover shadow-2xl">
            <div className="flex items-center justify-between border-b px-4 py-3">
              <p className="text-sm font-semibold">Notifications</p>
              {unseen.length > 0 && <button onClick={() => { void a.markInquiriesSeen(unseenInquiries.map((i) => i.id)) }} className="text-xs text-primary hover:underline">Mark all read</button>}
            </div>
            {recent.length ? (
              <ul className="max-h-80 overflow-y-auto">
                {recent.map((n) => (
                  <li key={`${n.kind}-${n.id}`}>
                    <button onClick={() => go(n.kind)} className="flex w-full gap-3 px-4 py-3 text-left hover:bg-accent">
                      <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', n.isNew ? 'bg-primary' : 'bg-transparent')} />
                      <span className="min-w-0">
                        <span className="block text-sm leading-snug"><span className={cn('font-medium', n.fit && 'text-primary')}>{n.title}</span> {n.body}</span>
                        <span className="block truncate text-xs text-muted-foreground">{n.sub} · {ago(n.at)}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : <p className="px-4 py-6 text-center text-sm text-muted-foreground">{a.inquirySync === 'error' ? 'Notifications are unavailable until the website inquiries rule is added.' : 'No notifications yet.'}</p>}
            <div className="flex items-center justify-between gap-2 border-t px-4 py-2.5 text-xs">
              <button onClick={() => go('inquiry')} className="text-primary hover:underline">Website inquiries</button>
              {perm === 'default' && <button onClick={() => void Notification.requestPermission().then(setPerm)} className="text-muted-foreground hover:text-foreground">Turn on desktop alerts</button>}
              {perm === 'granted' && <span className="flex items-center gap-1 text-muted-foreground"><Check className="size-3" />Desktop alerts on</span>}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
