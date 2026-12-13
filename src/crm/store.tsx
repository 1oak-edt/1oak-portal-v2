// The Prospecting CRM's store, with the same API as the REcap+ team admin store, kept in memory for the demo.
// Converting a prospect makes a Partner in the main portal store.
import { createContext, useContext, useState, type ReactNode } from 'react'
import { useStore } from '@/store'
import type { Script } from './scripts'
import type { FormDFiling, HiringSignal, Inquiry, InquiryStatus, OutreachBlock, Prospect, ProspectInput, ProspectPatch, SignalRun, SignalStatus, Touch, TouchKind, TouchOutcome } from './data'
import { seedBlocks, seedFormD, seedInquiries, seedProspects, seedSignals } from './seed'

export type ProspectTab = 'list' | 'inquiries' | 'signals' | 'formd' | 'blocks' | 'templates'
export type SignalProspectFields = {
  company: string; contact: string; type: string; fit: Prospect['fit']; market: string; assets: string[]
  email: string; phone: string; website: string; linkedin: string; note: string; assignee: string; flag: Prospect['flag']
}
export type ProspectSync = 'loading' | 'ready' | 'error'
let seq = 9000
const newId = (p = 'x') => `${p}${++seq}`
const nowIso = () => new Date().toISOString()
const todayIso = () => nowIso().slice(0, 10)
const lastRun = (daysAgo: number): SignalRun => ({ lastRun: new Date(Date.now() - daysAgo * 864e5).toISOString(), returned: 40, kept: 12, created: 9, matched: 1, screened: 3 })

// What converting a prospect hands over; the shape the REcap+ "convert to client" call passes
type ConvertInput = { name: string; type: string; contact: string; email: string; phone: string; lead: string; markets: string[]; assets: string[]; notes: string } & Record<string, unknown>

function useAdminValue() {
  const s = useStore()
  const user = s.user
  const [prospects, setProspects] = useState<Prospect[]>(seedProspects)
  const [blocks, setBlocks] = useState<OutreachBlock[]>(seedBlocks)
  const [templates, setTemplates] = useState<Script[]>([])
  const [inquiries, setInquiries] = useState<Inquiry[]>(seedInquiries)
  const [signals, setSignals] = useState<HiringSignal[]>(seedSignals)
  const [formD, setFormD] = useState<FormDFiling[]>(seedFormD)
  const [prospectTab, setProspectTab] = useState<ProspectTab>('list')
  const ok = async () => true
  const patchP = (ids: string[], f: (p: Prospect) => Partial<Prospect>) => setProspects((ps) => ps.map((p) => (ids.includes(p.id) ? { ...p, ...f(p) } : p)))
  const newProspect = (f: SignalProspectFields, source: string, hiring: Prospect['hiring'] = null): Prospect => ({
    id: newId('pr'), name: f.contact.trim() || f.company.trim(), company: f.company.trim(), email: f.email.trim().toLowerCase(), phone: f.phone.trim(), website: f.website.trim(), linkedin: f.linkedin.trim(),
    market: f.market.trim().toUpperCase(), type: f.type, fit: f.fit, assets: f.assets, note: f.note.trim(), source, status: 'New', assignee: f.assignee || null,
    at: todayIso(), touches: [], lastTouchAt: null, flag: f.flag, dqReason: '', comments: [], importId: '', importFile: '', hiring,
  })

  return {
    user, prospects, blocks, templates, inquiries, signals, formD, prospectTab, setProspectTab,
    inquirySync: 'ready' as ProspectSync, prospectSync: 'ready' as ProspectSync, signalRun: lastRun(4) as SignalRun | null, formDRun: lastRun(4) as SignalRun | null,
    notify: s.notify,
    // "Convert to a client" in REcap+ is "Convert to a partner" here: the prospect becomes an onboarding Partner
    addClient: (c: ConvertInput) => {
      const id = s.addPartner({
        name: c.name, type: c.type, status: 'Onboarding', contact: c.contact || c.name, email: c.email, phone: c.phone, city: '', state: c.markets[0] ?? '',
        commitment: 0, min_ticket: 250000, max_ticket: 1000000, target_yield: 10, assets: c.assets, markets: c.markets, lead: c.lead, since: todayIso(), prospect_id: null,
        payout: { method: 'Wire', bank: '', account: '', routing: '', verified: false }, processing_fee_pct: 0.5, servicing_spread: 1.5, notes: c.notes,
      })
      s.notify(`${c.name} converted to a partner. Set their commitment on the partner profile.`)
      return id
    },
    openClient: (id: string) => s.openPartner(id),
    addProspects: async (ps: ProspectInput[], importFile = '') => {
      const importId = newId('imp')
      setProspects((old) => [...old, ...ps.map((p) => ({ ...p, id: newId('pr'), at: todayIso(), touches: [], lastTouchAt: null, flag: null, dqReason: '', comments: [], importId, importFile, hiring: null }))])
      return ps.length
    },
    updateProspects: (ids: string[], patch: ProspectPatch) => { patchP(ids, () => patch); return ok() },
    removeProspects: (ids: string[]) => { setProspects((ps) => ps.filter((p) => !ids.includes(p.id))); return ok() },
    logTouch: (prospectId: string, t: { kind: TouchKind; outcome: TouchOutcome | ''; note: string }, blockId: string | null = null) => {
      const touch: Touch = { id: newId('t'), kind: t.kind, outcome: t.outcome, note: t.note.trim(), by: user, at: nowIso(), blockId }
      patchP([prospectId], (p) => {
        const status = t.outcome === 'Meeting booked' ? 'Meeting booked' : t.outcome === 'Not interested' ? 'Not a fit' : p.status === 'New' ? 'Contacted' : p.status
        return { touches: [...p.touches, touch], lastTouchAt: touch.at, status, ...(t.outcome === 'Meeting booked' ? { flag: 'Interested' as const } : {}), ...(t.outcome === 'Not interested' ? { flag: null, dqReason: p.dqReason || 'Not interested' } : {}) }
      })
      if (blockId) setBlocks((bs) => bs.map((b) => (b.id === blockId && !b.done.includes(prospectId) ? { ...b, done: [...b.done, prospectId] } : b)))
      return ok()
    },
    removeTouch: (prospectId: string, touchId: string) => {
      patchP([prospectId], (p) => { const touches = p.touches.filter((t) => t.id !== touchId); return { touches, lastTouchAt: touches.reduce<string | null>((m, t) => (!m || t.at > m ? t.at : m), null) } })
      return ok()
    },
    addComment: (prospectId: string, text: string) => { patchP([prospectId], (p) => ({ comments: [...p.comments, { id: newId('pc'), text: text.trim(), by: user, at: nowIso() }] })); return ok() },
    removeComment: (prospectId: string, commentId: string) => { patchP([prospectId], (p) => ({ comments: p.comments.filter((c) => c.id !== commentId) })); return ok() },

    openInquiries: () => { s.setView('prospecting'); setProspectTab('inquiries') },
    markInquiriesSeen: (ids: string[]) => { setInquiries((is) => is.map((i) => (ids.includes(i.id) && !i.seenBy.includes(user) ? { ...i, seenBy: [...i.seenBy, user] } : i))); return ok() },
    setInquiryStatus: (id: string, status: InquiryStatus) => { setInquiries((is) => is.map((i) => (i.id === id ? { ...i, status } : i))); return ok() },
    removeInquiry: (id: string) => { setInquiries((is) => is.filter((i) => i.id !== id)); return ok() },
    addInquiryAsProspect: async (i: Inquiry) => {
      const p = newProspect({ company: i.firm, contact: i.firstName, type: '', fit: 'High', market: '', assets: [], email: i.email, phone: i.phone, website: '', linkedin: '', note: i.markets ? `From the website: ${i.markets}` : 'Asked about investing with 1Oak on the website.', assignee: user, flag: 'Interested' }, 'Website inquiry')
      setProspects((ps) => [...ps, p])
      setInquiries((is) => is.map((x) => (x.id === i.id ? { ...x, status: 'Added', prospectId: p.id } : x)))
      return p.id
    },

    openSignals: () => { s.setView('prospecting'); setProspectTab('signals') },
    markSignalsSeen: (ids: string[]) => { setSignals((ss) => ss.map((x) => (ids.includes(x.id) && !x.seenBy.includes(user) ? { ...x, seenBy: [...x.seenBy, user] } : x))); return ok() },
    setSignalStatus: (id: string, status: SignalStatus) => { setSignals((ss) => ss.map((x) => (x.id === id ? { ...x, status } : x))); return ok() },
    addSignalAsProspect: async (sig: HiringSignal, f: SignalProspectFields) => {
      const p = newProspect(f, 'Hiring signal', { title: sig.title, company: sig.company, city: sig.city, state: sig.state, url: sig.url, postedAt: sig.postedAt, signalId: sig.id })
      setProspects((ps) => [...ps, p])
      setSignals((ss) => ss.map((x) => (x.id === sig.id ? { ...x, status: 'Added', prospectId: p.id } : x)))
      return p.id
    },

    setFormDStatus: (ids: string[], status: SignalStatus) => { setFormD((fs) => fs.map((f) => (ids.includes(f.id) ? { ...f, status } : f))); return ok() },
    addFormDAsProspect: async (ids: string[], f: SignalProspectFields) => {
      const p = newProspect(f, 'Form D filing')
      setProspects((ps) => [...ps, p])
      setFormD((fs) => fs.map((x) => (ids.includes(x.id) ? { ...x, status: 'Added', prospectId: p.id } : x)))
      return p.id
    },

    saveTemplate: async (t: Pick<Script, 'channel' | 'title' | 'tone' | 'audience' | 'body'>, id?: string) => {
      const tid = id ?? newId('tpl')
      setTemplates((ts) => (id ? ts.map((x) => (x.id === id ? { ...x, ...t } : x)) : [{ ...t, id: tid, builtIn: false, by: user, at: nowIso() }, ...ts]))
      return tid
    },
    removeTemplate: (id: string) => { setTemplates((ts) => ts.filter((t) => t.id !== id)); return ok() },

    addBlock: async (b: Omit<OutreachBlock, 'id' | 'done' | 'createdBy' | 'createdAt'>) => {
      const id = newId('bl')
      setBlocks((bs) => [...bs, { ...b, id, done: [], createdBy: user, createdAt: nowIso() }].sort((x, y) => `${x.date} ${x.start}`.localeCompare(`${y.date} ${y.start}`)))
      return id
    },
    updateBlock: (id: string, patch: Partial<Omit<OutreachBlock, 'id'>>) => { setBlocks((bs) => bs.map((b) => (b.id === id ? { ...b, ...patch } : b))); return ok() },
    addToBlock: (id: string, prospectIds: string[]) => { setBlocks((bs) => bs.map((b) => (b.id === id ? { ...b, prospectIds: [...new Set([...b.prospectIds, ...prospectIds])] } : b))); return ok() },
    removeFromBlock: (id: string, prospectId: string) => { setBlocks((bs) => bs.map((b) => (b.id === id ? { ...b, prospectIds: b.prospectIds.filter((x) => x !== prospectId), done: b.done.filter((x) => x !== prospectId) } : b))); return ok() },
    toggleBlockDone: (id: string, prospectId: string, done: boolean) => { setBlocks((bs) => bs.map((b) => (b.id === id ? { ...b, done: done ? [...new Set([...b.done, prospectId])] : b.done.filter((x) => x !== prospectId) } : b))); return ok() },
    removeBlock: (id: string) => { setBlocks((bs) => bs.filter((b) => b.id !== id)); return ok() },
  }
}

const Ctx = createContext<ReturnType<typeof useAdminValue> | null>(null)
export function AdminProvider({ children }: { children: ReactNode }) {
  return <Ctx.Provider value={useAdminValue()}>{children}</Ctx.Provider>
}
export function useAdmin() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useAdmin must be used inside AdminProvider')
  return v
}
