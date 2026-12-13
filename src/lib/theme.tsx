import { useSyncExternalStore } from 'react'
import { Moon, Sun } from 'lucide-react'
import { cn } from '@/lib/utils'

// Light / dark mode. Every page opens light; the visitor's choice is remembered in localStorage and applies to
// every page.
// The mode is the `dark` class on <html> (see the inline script in index.html and portal/index.html).
export type Mode = 'light' | 'dark'
const KEY = 'oak-portal-theme'
const listeners = new Set<() => void>()

export const getMode = (): Mode => (document.documentElement.classList.contains('dark') ? 'dark' : 'light')

export function setMode(mode: Mode) {
  document.documentElement.classList.toggle('dark', mode === 'dark')
  try { localStorage.setItem(KEY, mode) } catch { /* storage unavailable: the choice lasts for this page view */ }
  listeners.forEach((l) => l())
}

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }

export function useMode(): Mode {
  return useSyncExternalStore(subscribe, getMode, () => 'light')
}

export function ThemeToggle({ className }: { className?: string }) {
  const mode = useMode()
  const next: Mode = mode === 'dark' ? 'light' : 'dark'
  return (
    <button
      type="button"
      onClick={() => setMode(next)}
      aria-label={`Switch to ${next} mode`}
      title={`Switch to ${next} mode`}
      className={cn('inline-flex size-9 shrink-0 items-center justify-center rounded-full border text-foreground/80 transition-colors hover:border-primary hover:text-primary', className)}
    >
      {mode === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </button>
  )
}

// Colours for chart libraries that need literal values rather than CSS variables
export function useChartColors() {
  const dark = useMode() === 'dark'
  return {
    grid: dark ? 'rgba(255,255,255,0.06)' : 'rgba(24,24,27,0.08)',
    tick: dark ? '#a1a1aa' : '#5d5d66',
    cursor: dark ? 'rgba(255,255,255,0.15)' : 'rgba(24,24,27,0.2)',
    hover: dark ? 'rgba(255,255,255,0.04)' : 'rgba(24,24,27,0.04)',
    contrast: dark ? '#fafafa' : '#18181b',
    gold: '#e4c386',
    tooltip: { background: 'var(--popover)', border: '1px solid var(--border)', borderRadius: 10, fontSize: 12, color: 'var(--popover-foreground)' } as const,
  }
}
