import { StrictMode, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import 'leaflet/dist/leaflet.css'
import './index.css'
import { StoreProvider, useStore, type View } from './store'
import { AccessScreen, NewDealModal, Sidebar, Toast, Topbar } from './shell'
import { OverviewPage } from './pages/overview'
import { DealRecord } from './pages/deal'
import { InboxPage, LostPage, NplPage, TasksPage } from './pages/workspace'
import { PartnersPage } from './pages/partners'
import { AffiliatesPage } from './pages/affiliates'
import { ClientsPage } from './pages/clients'
import { CalendarPage, EventEditor } from './pages/calendar'
import { OutsidePortal } from './portals/portal'
import { AdminProvider } from './crm/store'
import { ProspectsPage } from './crm/prospects'
import { cn } from './lib/utils'
import { useReveal } from './fx'

const PAGES: Record<View, () => React.ReactNode> = {
  overview: OverviewPage,
  npl: NplPage,
  inbox: InboxPage,
  lost: LostPage,
  tasks: TasksPage,
  calendar: CalendarPage,
  prospecting: ProspectsPage,
  partners: PartnersPage,
  affiliates: AffiliatesPage,
  clients: ClientsPage,
}

function TeamApp() {
  const s = useStore()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [newDeal, setNewDeal] = useState(false)
  const Page = PAGES[s.view]
  const mainRef = useRef<HTMLElement>(null)
  useReveal(mainRef, `${s.view}:${s.partnerId ?? ''}:${s.clientId ?? ''}`)
  return (
    <AdminProvider>
      <div className="flex min-h-dvh bg-background">
        <Sidebar collapsed={collapsed} mobileOpen={mobileOpen} onNavigate={() => setMobileOpen(false)} />
        {mobileOpen && <div className="fixed inset-0 z-40 bg-black/60 lg:hidden" onClick={() => setMobileOpen(false)} />}
        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar onToggleSidebar={() => (window.innerWidth < 1024 ? setMobileOpen((v) => !v) : setCollapsed((v) => !v))} onNewDeal={() => setNewDeal(true)} />
          <main ref={mainRef} className={cn('mx-auto w-full flex-1 px-4 py-8 lg:px-8 2xl:px-10', s.view === 'overview' ? 'max-w-none' : 'max-w-[1500px]')}><Page /></main>
        </div>
        {s.open && <DealRecord />}
        {newDeal && <NewDealModal onClose={() => setNewDeal(false)} />}
        {s.eventDraft && <EventEditor />}
        <Toast />
      </div>
    </AdminProvider>
  )
}

function App() {
  const s = useStore()
  if (!s.access) return <AccessScreen />
  if (s.access.kind === 'user' && !s.preview) return <TeamApp />
  return <OutsidePortal />
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StoreProvider>
      <App />
    </StoreProvider>
  </StrictMode>,
)
