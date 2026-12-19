// Small touches adapted from the 21st.dev "Synapse Folio" blueprint template, in 1Oak's palette:
// - BlueprintGrid: drafting-paper grid whose cell under the pointer lights up
// - CityClock: live local time for the offices and markets the team works with
// - useReveal: cards ease up into place, staggered, as a page opens or they scroll into view
// All of it is decorative, honours reduced motion, and never captures touch scrolling.
import { useEffect, useRef, useState, type RefObject } from 'react'
import { cn } from '@/lib/utils'

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

// ---------------------------------------------------------------- blueprint grid
// Fills its positioned parent. The lit cell follows a fine pointer anywhere over the parent.
export function BlueprintGrid({ cell = 44, className, fade = true }: { cell?: number; className?: string; fade?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const lit = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const grid = ref.current
    const host = grid?.parentElement
    if (!grid || !host || !window.matchMedia('(pointer: fine)').matches) return
    let raf = 0
    let px = 0
    let py = 0
    const paint = () => {
      raf = 0
      const r = grid.getBoundingClientRect()
      const x = px - r.left
      const y = py - r.top
      const el = lit.current
      if (!el) return
      if (x < 0 || y < 0 || x > r.width || y > r.height) { el.style.opacity = '0'; return }
      el.style.transform = `translate(${Math.floor(x / cell) * cell}px, ${Math.floor(y / cell) * cell}px)`
      el.style.opacity = '1'
    }
    const move = (e: PointerEvent) => { px = e.clientX; py = e.clientY; if (!raf) raf = requestAnimationFrame(paint) }
    const leave = () => { if (lit.current) lit.current.style.opacity = '0' }
    host.addEventListener('pointermove', move)
    host.addEventListener('pointerleave', leave)
    return () => { host.removeEventListener('pointermove', move); host.removeEventListener('pointerleave', leave); cancelAnimationFrame(raf) }
  }, [cell])
  return (
    <div ref={ref} aria-hidden className={cn('blueprint pointer-events-none absolute inset-0 overflow-hidden', fade && 'blueprint-fade', className)} style={{ ['--cell' as string]: `${cell}px` }}>
      <span ref={lit} className="blueprint-cell" style={{ width: cell, height: cell }} />
    </div>
  )
}

// ---------------------------------------------------------------- city clock
const CITIES = [
  { code: 'DEN', tz: 'America/Denver', name: 'Denver' },
  { code: 'NYC', tz: 'America/New_York', name: 'New York' },
]
const timeIn = (tz: string) => {
  try { return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: tz }).format(new Date()) } catch { return '' }
}
export function CityClock({ className }: { className?: string }) {
  const [, tick] = useState(0)
  useEffect(() => {
    const id = window.setInterval(() => tick((n) => n + 1), 20000)
    return () => window.clearInterval(id)
  }, [])
  return (
    <div className={cn('items-center gap-4 font-mono text-[10.5px] uppercase tracking-[0.08em] text-muted-foreground', className)} aria-label="Local times">
      {CITIES.map((c) => (
        <span key={c.code} className="flex flex-col items-end leading-[1.35]" title={`${c.name} local time`}>
          <span className="opacity-60">{c.code}</span>
          <span className="tabular-nums text-foreground/80">{timeIn(c.tz)}</span>
        </span>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------- reveal on scroll
// Cards present when `key` changes (a page opening) rise into place, staggered; ones further down do it as they scroll in.
// Only cards found at that moment are animated, and the attributes come off once they've landed, so nothing added later
// (or dragged, or re-rendered) can be left hidden or slowed by a transition.
export function useReveal(root: RefObject<HTMLElement | null>, key: unknown) {
  useEffect(() => {
    const el = root.current
    if (!el || reduced() || !('IntersectionObserver' in window)) return
    const cards = Array.from(el.querySelectorAll<HTMLElement>('[data-slot="card"]')).filter((c) => !c.parentElement?.closest('[data-slot="card"]'))
    const timers: number[] = []
    const io = new IntersectionObserver((entries) => {
      let order = 0 // stagger within each batch that comes into view together
      for (const e of entries) {
        if (!e.isIntersecting) continue
        const c = e.target as HTMLElement
        io.unobserve(c)
        c.style.setProperty('--i', String(Math.min(order++, 8)))
        c.setAttribute('data-in', '')
        timers.push(window.setTimeout(() => { c.removeAttribute('data-rv'); c.removeAttribute('data-in'); c.style.removeProperty('--i') }, 1300))
      }
    }, { rootMargin: '0px 0px -6% 0px' })
    for (const c of cards) { c.setAttribute('data-rv', ''); io.observe(c) }
    return () => {
      io.disconnect()
      timers.forEach(clearTimeout)
      for (const c of cards) { c.removeAttribute('data-rv'); c.removeAttribute('data-in'); c.style.removeProperty('--i') }
    }
  }, [root, key])
}

// ---------------------------------------------------------------- ticker name
// The signed-in person's full name in the wordmark's serif (italic, deep gold) at the heading's own size. It resolves
// like a quote board: every letter starts as a rolling figure ($ % . 0-9) and locks in, left to right, while a hairline
// gold scan sweeps beneath it and fades. The real name holds the width from the first frame, so nothing around it moves.
// Reduced motion shows the name at once.
const GLYPHS = '0123456789$%.+'
export function TickerName({ name, className }: { name: string; className?: string }) {
  const still = reduced()
  const [shown, setShown] = useState(still ? name : '')
  const [phase, setPhase] = useState<'run' | 'sweep' | 'done'>(still ? 'done' : 'run')
  useEffect(() => {
    if (still) return
    setPhase('run')
    const start = performance.now() + 250
    const per = 55 // ms between letters locking in
    const roll = 260 // each letter rolls this long before it locks
    let raf = 0
    let tick = 0
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      if ((tick = (tick + 1) % 2)) return // roll at ~30fps, like a board, not a blur
      const t = now - start
      let out = ''
      let locked = 0
      for (let i = 0; i < name.length; i++) {
        const ch = name[i]
        if (ch === ' ' || t >= i * per + roll) { out += ch; locked++ }
        else if (t < i * per - 120) out += '\u2007' // figure space: not yet on the board
        else out += GLYPHS[Math.floor(Math.random() * GLYPHS.length)]
      }
      setShown(out)
      if (locked === name.length) { cancelAnimationFrame(raf); setPhase('sweep'); window.setTimeout(() => setPhase('done'), 1300) }
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [name, still])
  return (
    <span className={cn('ticker-name', phase !== 'done' && `ticker-${phase}`, className)} aria-label={name}>
      <span aria-hidden className="ticker-hold">{name}</span>
      <span aria-hidden className="ticker-face">{shown}</span>
    </span>
  )
}
