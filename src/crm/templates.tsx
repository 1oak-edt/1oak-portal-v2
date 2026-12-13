// Template bank: the 1Oak capital-raising script bank plus the team's own scripts.
// Scripts open in a pop-up, can be copied (with a prospect's details filled in when opened from their record),
// and any script can be duplicated as a starting point for a new one.
import { useMemo, useState, type FormEvent } from 'react'
import { Check, Copy, CopyPlus, Mail, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge, Btn, Card, Empty, Modal, inputCls, labelCls } from '@/ui'
import type { Prospect } from './data'
import { stateName } from './normalize'
import { BUILT_IN_SCRIPTS, CHANNEL_GUIDE, PHRASES, SCRIPT_AUDIENCES, SCRIPT_CHANNELS, SCRIPT_TONES, type Script, type ScriptChannel } from './scripts'
import { useAdmin } from './store'
import { EmailComposer } from './email'

// The bubbles every email has to have filled in: who it is to, their company, where, and what they buy.
// In a script they are written as {{FirstName}}, {{Firm}}, {{Market}} and {{AssetClass}}.
export const BUBBLES = [
  { token: 'FirstName', label: 'Name', example: 'e.g. Jane' },
  { token: 'Firm', label: 'Company name', example: 'e.g. Halden Capital' },
  { token: 'Market', label: 'State or market', example: 'e.g. Texas' },
  { token: 'AssetClass', label: 'Asset', example: 'e.g. multifamily' },
] as const

// Puts text into a textarea where the cursor is (or over the selection) and leaves the cursor after it
function insertAtCursor(id: string, text: string) {
  const el = document.getElementById(id)
  if (!(el instanceof HTMLTextAreaElement)) return
  el.setRangeText(text, el.selectionStart, el.selectionEnd, 'end')
  el.focus()
}

// Values for {{Tokens}}: the rep always, the prospect when there is one. Anything unknown stays as a token to fill by hand.
export function tokenValues(rep: string, p?: Prospect | null): Record<string, string> {
  const v: Record<string, string> = { RepName: rep, Signature: `${rep}, 1Oak Capital` }
  if (!p) return v
  const contact = p.name && p.name !== p.company ? p.name : ''
  if (contact) v.FirstName = contact.split(/\s|&/)[0]
  if (p.company || p.name) v.Firm = p.company || p.name
  if (p.market) v.Market = stateName(p.market)
  if (p.assets.length) v.AssetClass = p.assets[0] === 'SFR' ? 'single-family rental' : p.assets[0].toLowerCase()
  return v
}
export const fill = (body: string, values: Record<string, string>) => body.replace(/\{\{(\w+)\}\}/g, (m, k: string) => values[k] ?? m)

// Shows the script with any unfilled {{Tokens}} highlighted
function ScriptText({ text }: { text: string }) {
  return (
    <div className="whitespace-pre-wrap rounded-lg border bg-background p-4 text-sm leading-relaxed">
      {text.split(/(\{\{\w+\}\}|^[A-Z][A-Z0-9 ()\-,'"]{3,}$)/m).map((part, i) =>
        /^\{\{\w+\}\}$/.test(part) ? (BUBBLES.some((b) => `{{${b.token}}}` === part)
          ? <mark key={i} className="mx-0.5 inline-block rounded-full border border-primary/50 bg-primary/15 px-2 text-[13px] font-medium leading-5 text-primary">{BUBBLES.find((b) => `{{${b.token}}}` === part)!.label}</mark>
          : <mark key={i} className="rounded bg-primary/20 px-0.5 text-foreground">{part}</mark>)
        : /^[A-Z][A-Z0-9 ()\-,'"]{3,}$/.test(part) ? <span key={i} className="font-mono text-[11px] font-semibold tracking-wider text-primary">{part}</span>
        : <span key={i}>{part}</span>)}
    </div>
  )
}

export function ScriptModal({ script, prospect, onClose, onDuplicate, onEdit }: { script: Script; prospect?: Prospect | null; onClose: () => void; onDuplicate?: () => void; onEdit?: () => void }) {
  const a = useAdmin()
  const [copied, setCopied] = useState(false)
  const [emailing, setEmailing] = useState(false)
  const text = fill(script.body, tokenValues(a.user, prospect))
  const left = new Set(text.match(/\{\{\w+\}\}/g) ?? [])
  const phrase = script.channel === PHRASES
  const copy = async () => {
    try { await navigator.clipboard.writeText(phrase ? script.title : text); setCopied(true); window.setTimeout(() => setCopied(false), 2000) }
    catch { a.notify('Copy didn\'t work in this browser. Select the text and copy it instead.') }
  }
  if (phrase) return (
    <Modal title="Internal phrase" onClose={onClose} wide>
      <p className="font-serif text-3xl italic leading-tight text-primary">“{script.title}”</p>
      <p className="eyebrow mb-2 mt-6">What it means</p>
      <p className="whitespace-pre-wrap text-sm leading-relaxed">{script.body}</p>
      {!script.builtIn && <p className="mt-4 text-xs text-muted-foreground">Added by {script.by}</p>}
      <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
        {onEdit && <Btn onClick={onEdit}><Pencil />Edit</Btn>}
        <Btn variant="primary" onClick={() => void copy()}>{copied ? <><Check />Copied</> : <><Copy />Copy phrase</>}</Btn>
      </div>
    </Modal>
  )
  return (
    <Modal title={script.title} onClose={onClose} wide>
      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        <Badge tone="gold">{script.channel}</Badge>
        {script.tone !== 'Reference' && <Badge tone="outline">{script.tone}</Badge>}
        <Badge tone="outline">{script.audience}</Badge>
        {!script.builtIn && <Badge tone="muted">By {script.by}</Badge>}
      </div>
      {prospect && <p className="mb-3 text-xs text-muted-foreground">Filled in for {prospect.company || prospect.name} and you. Highlighted tokens still need your input.</p>}
      <div className="max-h-[55vh] overflow-y-auto"><ScriptText text={text} /></div>
      {left.size > 0 && <p className="mt-2 text-xs text-muted-foreground">To fill before sending: {[...left].join(' ')}</p>}
      <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
        {onEdit && <Btn onClick={onEdit}><Pencil />Edit</Btn>}
        {onDuplicate && <Btn onClick={onDuplicate}><CopyPlus />Make my own version</Btn>}
        {prospect && script.channel === 'Cold email' ? (
          <>
            <Btn onClick={() => void copy()}>{copied ? <><Check />Copied</> : <><Copy />Copy script</>}</Btn>
            <Btn variant="primary" onClick={() => setEmailing(true)}><Mail />Send as an email</Btn>
          </>
        ) : <Btn variant="primary" onClick={() => void copy()}>{copied ? <><Check />Copied</> : <><Copy />Copy script</>}</Btn>}
      </div>
      {emailing && prospect && <EmailComposer script={script} prospect={prospect} onClose={() => setEmailing(false)} />}
    </Modal>
  )
}

export function ScriptEditor({ start, id, onClose }: { start: Pick<Script, 'channel' | 'title' | 'tone' | 'audience' | 'body'>; id?: string; onClose: () => void }) {
  const a = useAdmin()
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [channel, setChannel] = useState<ScriptChannel>(start.channel)
  const phrase = channel === PHRASES
  const noun = phrase ? 'phrase' : 'script'
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const v = (k: string) => String(f.get(k) ?? '').trim()
    if (!v('title')) return setErr(phrase ? 'Write the phrase.' : 'Give the script a title.')
    if (!v('body')) return setErr(phrase ? 'Explain what the phrase means.' : 'Write the script.')
    setBusy(true)
    const saved = await a.saveTemplate({ channel, title: v('title').replace(/^["“]|["”]$/g, ''), tone: phrase ? 'Reference' : v('tone'), audience: phrase ? 'Any audience' : v('audience'), body: v('body') }, id)
    setBusy(false)
    if (!saved) return
    a.notify(id ? `${phrase ? 'Phrase' : 'Script'} updated` : `${phrase ? 'Phrase' : 'Script'} added to the Template bank`)
    onClose()
  }
  return (
    <Modal title={id ? `Edit ${noun}` : `New ${noun}`} onClose={onClose} wide>
      <form onSubmit={(e) => void submit(e)} noValidate className="grid gap-4 sm:grid-cols-3">
        <div className="sm:col-span-3"><label htmlFor="sc-title" className={labelCls}>{phrase ? 'The phrase' : 'Title'}</label><input id="sc-title" name="title" defaultValue={start.title} autoFocus placeholder={phrase ? 'e.g. High speed, low drag' : ''} className={inputCls} /></div>
        <div className={cn(phrase && 'sm:col-span-3')}><label htmlFor="sc-channel" className={labelCls}>Section</label><select id="sc-channel" value={channel} onChange={(e) => setChannel(e.target.value as ScriptChannel)} className={inputCls}>{SCRIPT_CHANNELS.map((c) => <option key={c}>{c}</option>)}</select></div>
        {!phrase && <div><label htmlFor="sc-tone" className={labelCls}>Tone</label><select id="sc-tone" name="tone" defaultValue={start.tone === 'Reference' && start.channel === PHRASES ? 'Professional' : start.tone} className={inputCls}>{[...SCRIPT_TONES, 'Reference'].map((t) => <option key={t}>{t}</option>)}</select></div>}
        {!phrase && <div><label htmlFor="sc-audience" className={labelCls}>Audience</label><select id="sc-audience" name="audience" defaultValue={start.audience} className={inputCls}>{SCRIPT_AUDIENCES.map((t) => <option key={t}>{t}</option>)}</select></div>}
        <div className="sm:col-span-3">
          <label htmlFor="sc-body" className={labelCls}>{phrase ? 'What it means' : 'Script'}</label>
          {!phrase && (
            <p className="mb-2 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">Add a bubble to fill in at send time:
              {BUBBLES.map((b) => <button key={b.token} type="button" onClick={() => insertAtCursor('sc-body', `{{${b.token}}}`)} className="rounded-full border border-primary/50 bg-primary/15 px-2.5 py-0.5 font-medium text-primary transition-colors hover:bg-primary/25">+ {b.label}</button>)}
            </p>
          )}
          <textarea id="sc-body" name="body"defaultValue={start.body} rows={phrase ? 5 : 14} placeholder={phrase ? 'When we say it, what we mean, and when to use it' : ''} className={cn(inputCls, 'h-auto py-2 leading-relaxed', !phrase && 'font-mono text-[13px]')} />
          {!phrase && <p className="mt-1.5 text-xs text-muted-foreground">The bubbles are written as {'{{FirstName}}'}, {'{{Firm}}'}, {'{{Market}}'} and {'{{AssetClass}}'}, and are filled in by hand every time the script is sent as an email. {'{{RepName}}'} fills in automatically, and {'{{Signature}}'} marks where your Gmail signature goes. Lines in CAPITALS show as section labels.</p>}
        </div>
        {err && <p role="alert" className="text-sm text-red-600 dark:text-red-300 sm:col-span-3">{err}</p>}
        <div className="flex flex-wrap items-center justify-between gap-2 sm:col-span-3">
          {id ? (confirming
            ? <span className="flex items-center gap-2 text-sm">Delete this {noun}?<Btn size="sm" variant="danger" onClick={() => { void a.removeTemplate(id); onClose() }}>Delete</Btn><Btn size="sm" onClick={() => setConfirming(false)}>Keep</Btn></span>
            : <Btn variant="ghost" onClick={() => setConfirming(true)}><Trash2 />Delete</Btn>) : <span />}
          <span className="flex gap-2"><Btn onClick={onClose}>Cancel</Btn><Btn type="submit" variant="primary" disabled={busy}>{busy ? 'Saving…' : `Save ${noun}`}</Btn></span>
        </div>
      </form>
    </Modal>
  )
}

type Opened = { script: Script } | { edit: Pick<Script, 'channel' | 'title' | 'tone' | 'audience' | 'body'>; id?: string } | null

// The bank itself. With `prospect`, it works as a picker: scripts open filled in for that prospect.
// `start` is the section it opens on.
export function TemplateBank({ prospect = null, compact = false, start }: { prospect?: Prospect | null; compact?: boolean; start?: ScriptChannel }) {
  const a = useAdmin()
  const [channel, setChannel] = useState<ScriptChannel | 'All'>(start ?? (compact ? 'Office call' : 'All'))
  const [audience, setAudience] = useState('All')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<Opened>(null)
  const all = useMemo(() => [...a.templates, ...BUILT_IN_SCRIPTS], [a.templates])
  const list = all
    .filter((s) => channel === 'All' || s.channel === channel)
    .filter((s) => audience === 'All' || s.audience === audience || s.audience === 'Any audience')
    .filter((s) => !q.trim() || `${s.title} ${s.body} ${s.tone}`.toLowerCase().includes(q.trim().toLowerCase()))
  const count = (c: ScriptChannel) => all.filter((s) => s.channel === c).length
  const copyOf = (s: Script) => ({ channel: s.channel, title: `${s.title} (my version)`, tone: s.tone, audience: s.audience, body: s.body })
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label="Channel" className="mr-auto flex flex-wrap gap-1">
          {(['All', ...SCRIPT_CHANNELS] as const).map((c) => (
            <button key={c} role="tab" aria-selected={channel === c} onClick={() => setChannel(c)} className={cn('rounded-full border px-3 py-1.5 text-sm transition-colors', channel === c ? 'border-primary bg-primary/15 font-medium text-primary' : 'text-muted-foreground hover:text-foreground')}>
              {c}{c !== 'All' && <span className="ml-1.5 text-xs opacity-70">{count(c)}</span>}
            </button>
          ))}
        </div>
        <div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search scripts" aria-label="Search scripts" className={cn(inputCls, 'w-48 pl-9')} /></div>
        <select aria-label="Audience" value={audience} onChange={(e) => setAudience(e.target.value)} className={cn(inputCls, 'w-auto')}><option value="All">Every audience</option>{SCRIPT_AUDIENCES.filter((x) => x !== 'Any audience').map((x) => <option key={x}>{x}</option>)}</select>
        {!compact && <Btn variant="primary" onClick={() => setOpen({ edit: { channel: channel === 'All' ? 'Cold email' : channel, title: '', tone: channel === PHRASES ? 'Reference' : 'Professional', audience: 'Any audience', body: '' } })}><Plus />{channel === PHRASES ? 'New phrase' : 'New script'}</Btn>}
      </div>
      {channel !== 'All' && <p className="mb-4 rounded-lg border bg-card px-4 py-3 text-sm text-muted-foreground">{CHANNEL_GUIDE[channel]}</p>}
      {list.length ? (
        <div className={cn('grid gap-3', compact ? 'sm:grid-cols-2' : 'sm:grid-cols-2 xl:grid-cols-3')}>
          {list.map((s) => s.channel === PHRASES ? (
            <Card key={s.id} className="flex flex-col">
              <button onClick={() => setOpen({ script: s })} className="flex flex-1 flex-col gap-2 p-4 text-left transition-colors hover:bg-accent/50">
                <span className="flex items-center gap-1.5"><Badge tone="gold">Internal phrase</Badge>{!s.builtIn && <Badge tone="muted">{s.by}</Badge>}</span>
                <span className="font-serif text-xl italic leading-snug text-primary">“{s.title}”</span>
                <span className="line-clamp-3 text-xs text-muted-foreground">{s.body}</span>
              </button>
              {!compact && !s.builtIn && <div className="flex items-center justify-end border-t px-2 py-1.5"><Btn size="sm" variant="ghost" onClick={() => setOpen({ edit: s, id: s.id })}><Pencil />Edit</Btn></div>}
            </Card>
          ) : (
            <Card key={s.id} className="flex flex-col">
              <button onClick={() => setOpen({ script: s })} className="flex flex-1 flex-col gap-2 p-4 text-left transition-colors hover:bg-accent/50">
                <span className="flex flex-wrap items-center gap-1.5">
                  <Badge tone="gold">{s.channel}</Badge>
                  {s.tone !== 'Reference' && <Badge tone="outline">{s.tone}</Badge>}
                  <Badge tone="outline">{s.audience}</Badge>
                  {!s.builtIn && <Badge tone="green">Team</Badge>}
                </span>
                <span className="font-medium leading-snug">{s.title}</span>
                <span className="line-clamp-3 whitespace-pre-line text-xs text-muted-foreground">{s.body.replace(/^Subject[^\n]*\n+/i, '').slice(0, 220)}</span>
              </button>
              {!compact && (
                <div className="flex items-center justify-end gap-1 border-t px-2 py-1.5">
                  {!s.builtIn && <Btn size="sm" variant="ghost" onClick={() => setOpen({ edit: s, id: s.id })}><Pencil />Edit</Btn>}
                  <Btn size="sm" variant="ghost" onClick={() => setOpen({ edit: copyOf(s) })}><CopyPlus />Duplicate</Btn>
                </div>
              )}
            </Card>
          ))}
        </div>
      ) : <Empty>{channel === PHRASES && !q.trim() ? 'No phrases yet. Use "New phrase" to add the first one and explain what it means.' : <>No scripts match. {!compact && 'Use "New script" to write one.'}</>}</Empty>}
      {open && 'script' in open && (
        <ScriptModal script={open.script} prospect={prospect} onClose={() => setOpen(null)}
          onDuplicate={compact || open.script.channel === PHRASES ? undefined : () => setOpen({ edit: copyOf(open.script) })}
          onEdit={!compact && !open.script.builtIn ? () => setOpen({ edit: open.script, id: open.script.id }) : undefined} />
      )}
      {open && 'edit' in open && <ScriptEditor start={open.edit} id={open.id} onClose={() => setOpen(null)} />}
    </>
  )
}
