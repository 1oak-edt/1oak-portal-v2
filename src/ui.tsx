// Small UI kit for the portal, following shadcn/ui conventions (card, badge, button, dialog) on the Baroworks tokens.
import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { TrendingDown, TrendingUp, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { initials } from './data/model'
import { BlueprintGrid, TickerName } from './fx'

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div data-slot="card" className={cn('min-w-0 rounded-xl border bg-card text-card-foreground shadow-xs', className)}>{children}</div>
}
export function CardHead({ title, desc, action, className }: { title: ReactNode; desc?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-start justify-between gap-3 p-6 pb-0', className)}>
      <div className="min-w-0">
        <h3 className="text-base font-semibold leading-tight tracking-tight">{title}</h3>
        {desc && <p className="mt-1 text-sm text-muted-foreground">{desc}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}

type BadgeTone = 'default' | 'gold' | 'outline' | 'green' | 'red' | 'muted'
const BADGE: Record<BadgeTone, string> = {
  default: 'bg-foreground/10 text-foreground',
  gold: 'bg-primary/15 text-primary',
  outline: 'border text-foreground/80',
  green: 'bg-emerald-400/10 text-emerald-700 dark:text-emerald-300',
  red: 'bg-red-400/10 text-red-600 dark:text-red-300',
  muted: 'bg-muted text-muted-foreground',
}
export function Badge({ tone = 'default', className, children }: { tone?: BadgeTone; className?: string; children: ReactNode }) {
  return <span className={cn('inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium [&>svg]:size-3', BADGE[tone], className)}>{children}</span>
}

type BtnVariant = 'primary' | 'outline' | 'ghost' | 'danger'
const BTN: Record<BtnVariant, string> = {
  primary: 'bg-primary text-primary-foreground hover:bg-primary/90',
  outline: 'border bg-transparent hover:bg-accent',
  ghost: 'hover:bg-accent text-muted-foreground hover:text-foreground',
  danger: 'border border-red-400/30 text-red-600 dark:text-red-300 hover:bg-red-400/10',
}
export function Btn({ variant = 'outline', size = 'md', className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: 'sm' | 'md' | 'icon' }) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        'inline-flex shrink-0 items-center justify-center gap-2 rounded-md text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-40 [&>svg]:size-4',
        size === 'sm' ? 'h-8 px-3 text-[13px]' : size === 'icon' ? 'size-9' : 'h-9 px-4',
        BTN[variant],
        className,
      )}
    />
  )
}

export const inputCls = 'h-9 w-full rounded-md border border-input bg-background px-3 text-sm outline-none transition placeholder:text-muted-foreground/60 focus:border-primary focus:ring-2 focus:ring-primary/20'
export const labelCls = 'mb-1.5 block text-xs font-medium text-muted-foreground'

export function Avatar({ name, className }: { name: string; className?: string }) {
  return <span title={name} className={cn('inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[10px] font-semibold text-primary', className)}>{initials(name)}</span>
}

// Metric tile in the shadcn dashboard "section card" style: value, trend badge, two-line footer
export function StatCard({ label, value, trend, up = true, foot, sub }: { label: string; value: string; trend?: string; up?: boolean; foot: string; sub: string }) {
  const Icon = up ? TrendingUp : TrendingDown
  return (
    <Card className="stat-frame @container/card bg-gradient-to-t from-primary/[0.06] to-card">
      <div className="flex items-start justify-between gap-2 p-6 pb-3">
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="kpi-value mt-1.5 text-2xl font-semibold tabular-nums tracking-tight @[220px]/card:text-3xl">{value}</p>
        </div>
        {trend && <Badge tone="outline"><Icon />{trend}</Badge>}
      </div>
      <div className="px-6 pb-5 text-sm">
        <p className="flex items-center gap-1.5 font-medium">{foot}<Icon className="size-4 text-primary" /></p>
        <p className="text-muted-foreground">{sub}</p>
      </div>
    </Card>
  )
}

// The page behind open dialogs stays still. Counted, so stacked dialogs release the lock only when the last one closes.
let openDialogs = 0
function lockPageScroll() {
  if (openDialogs++ === 0) {
    const bar = window.innerWidth - document.documentElement.clientWidth
    document.documentElement.style.overflow = 'hidden'
    document.body.style.overflow = 'hidden'
    document.body.style.paddingRight = bar > 0 ? `${bar}px` : '' // no layout jump where the scrollbar was
  }
  return () => {
    if (--openDialogs === 0) { document.documentElement.style.overflow = ''; document.body.style.overflow = ''; document.body.style.paddingRight = '' }
  }
}

// The title bar stays in view; only the dialog's body scrolls, and scrolling never spills over to the page behind
export function Modal({ title, onClose, children, wide, xl }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean; xl?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => lockPageScroll(), [])
  useEffect(() => {
    // With dialogs stacked, Escape closes only the one on top
    const k = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      const open = document.querySelectorAll('[role="dialog"]')
      if (open[open.length - 1] === ref.current) onClose()
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center overscroll-contain bg-black/70 p-3 backdrop-blur-sm sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} className={cn('flex max-h-[calc(100dvh-1.5rem)] w-full flex-col overflow-hidden rounded-xl border bg-popover shadow-2xl sm:max-h-[calc(100dvh-2rem)]', xl ? 'max-w-5xl' : wide ? 'max-w-2xl' : 'max-w-md')}>
        <div className="flex shrink-0 items-center justify-between gap-3 border-b px-6 py-4">
          <h2 className="min-w-0 truncate text-base font-semibold" title={title}>{title}</h2>
          <Btn variant="ghost" size="icon" onClick={onClose} aria-label="Close"><X /></Btn>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-6">{children}</div>
      </div>
    </div>
  )
}

// grid: the drafting-paper backdrop from the blueprint template, with the cell under the pointer lit (used on Overview)
// name: the signed-in person's full name, shown after the title with the ticker effect (see TickerName)
export function PageHead({ title, name, desc, children, grid }: { title: string; name?: string; desc?: string; children?: ReactNode; grid?: boolean }) {
  return (
    <div className={cn('relative mb-7 flex flex-wrap items-end justify-between gap-3', grid && '-mx-4 -mt-8 px-4 pb-6 pt-10 lg:-mx-8 lg:px-8 2xl:-mx-10 2xl:px-10')}>
      {grid && <BlueprintGrid cell={40} className="text-foreground" />}
      <div className="relative">
        <h1 className="text-2xl font-semibold tracking-tight">{title}{name && <> <TickerName name={name} /></>}</h1>
        {desc && <p className="mt-1 text-sm text-muted-foreground">{desc}</p>}
      </div>
      {children && <div className="relative flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-lg border border-dashed px-4 py-10 text-center text-sm text-muted-foreground">{children}</div>
}
