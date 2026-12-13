// Send an email to a prospect from a Template bank script: fill in the bubbles every email needs (name, company name,
// state or market, asset) and whatever else the script asks for, check the wording, then send it from your own 1Oak Gmail.
// A sent email is logged on the prospect as an "Emailed" reachout.
import { useEffect, useMemo, useState } from 'react'
import { ExternalLink, PenLine, RotateCcw, Send } from 'lucide-react'
import { cn } from '@/lib/utils'
import { GmailError, SIGNATURE_MARK, composeUrl, gmailConnected, loadSignature, sendGmail, senderEmail, validEmail } from '@/lib/gmail'
import { Btn, Modal, inputCls, labelCls } from '@/ui'
import type { Prospect } from './data'
import type { Script } from './scripts'
import { useAdmin } from './store'
import { BUBBLES, fill, tokenValues } from './templates'

// What each fillable field is for, shown under its box
const FIELD_HINT: Record<string, string> = {
  FirstName: 'Who the email is to', Firm: 'Their company', Market: 'The market you\'re writing about', AssetClass: 'e.g. multifamily',
  BuyBox: 'What they buy', Hook: 'A recent acquisition, fund close or post', RepName: 'Your name', RepPhone: 'Your direct line', CalendarLink: 'Your booking link',
  MailingAddress: '1Oak\'s physical mailing address, for the footer every cold email needs',
}
// The scripts' footer writes the mailing address as a bracketed placeholder; treat it as a field like the rest
const asTokens = (body: string) => body.replace(/\[physical mailing address\]/gi, '{{MailingAddress}}')
// Anything else still in [square brackets] is a placeholder someone has to replace before sending
const bracketsIn = (text: string) => [...new Set(text.match(/\[[a-z][^\]\n]*\]/g) ?? [])]
const label = (token: string) => BUBBLES.find((b) => b.token === token)?.label ?? token.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase()).replace(/ ([A-Z])/g, (_, c: string) => ` ${c.toLowerCase()}`)
const tokensIn = (text: string) => [...new Set([...text.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]))]

// Your own details (direct line, booking link) are remembered in this browser, so you fill them once
const MINE = ['RepPhone', 'CalendarLink', 'MailingAddress']
const mineKey = (user: string) => `oak-rep-fields:${user}`
const loadMine = (user: string): Record<string, string> => { try { return JSON.parse(localStorage.getItem(mineKey(user)) ?? '{}') as Record<string, string> } catch { return {} } }
const saveMine = (user: string, v: Record<string, string>) => { try { localStorage.setItem(mineKey(user), JSON.stringify(Object.fromEntries(MINE.filter((k) => v[k]).map((k) => [k, v[k]])))) } catch { /* not remembered this time */ } }

// A script opens with its subject line, or with a choice of them ("Subject A: ...", "Subject B: ..."); the rest is the email
function split(text: string) {
  const subjects: string[] = []
  let rest = text.trimStart()
  for (let m = /^Subject(?: [A-Z0-9])?:[ \t]*([^\n]*)\n*/i.exec(rest); m; m = /^Subject(?: [A-Z0-9])?:[ \t]*([^\n]*)\n*/i.exec(rest)) {
    if (m[1].trim()) subjects.push(m[1].trim())
    rest = rest.slice(m[0].length)
  }
  // Lines in CAPITALS, such as "BUMP (day 3)", are section headings: the first email runs up to the first one,
  // and each section after it is a follow-up that can be sent in its place
  const parts = rest.split(/^([A-Z][A-Z0-9 ,'"-]{2,}(?: \([^)\n]*\))?)$/m)
  const followUps: { title: string; body: string }[] = []
  for (let i = 1; i < parts.length; i += 2) if (parts[i + 1]?.trim()) followUps.push({ title: parts[i].trim(), body: parts[i + 1].trim() })
  return { subjects, body: parts[0].trim(), followUps }
}
const sentence = (heading: string) => heading.charAt(0) + heading.slice(1).toLowerCase()

export function EmailComposer({ script, prospect: p, onClose }: { script: Script; prospect: Prospect; onClose: () => void }) {
  const a = useAdmin()
  const from = senderEmail()
  // What the prospect's record offers. The bubbles are never taken from it automatically: they are typed (or
  // accepted with one click) for every email, so nobody sends a stale name, company, market or asset without looking at it.
  const record = useMemo((): Record<string, string> => ({ ...tokenValues(a.user, p), Signature: SIGNATURE_MARK }), [a.user, p])
  const known = useMemo(() => Object.fromEntries(Object.entries(record).filter(([k]) => !BUBBLES.some((b) => b.token === k))), [record])
  // The other fields this script still needs, beyond the bubbles and what the record provides
  const template = useMemo(() => asTokens(script.body), [script.body])
  // Which part of the script is being sent: -1 is the first email, otherwise one of its follow-ups
  const [part, setPart] = useState(-1)
  const needed = useMemo(() => { const t = split(template); return tokensIn(part < 0 ? `${t.subjects.join('\n')}\n${t.body}` : t.followUps[part].body).filter((k) => !known[k] && !BUBBLES.some((b) => b.token === k)) }, [template, known, part])
  const [fields, setFields] = useState<Record<string, string>>(() => loadMine(a.user))
  const filled = split(fill(template, { ...known, ...Object.fromEntries(Object.entries(fields).filter(([, v]) => v.trim())) }))
  const [to, setTo] = useState(p.email)
  // Which of the script's subject lines is in use, when it offers more than one
  const [pick, setPick] = useState(0)
  // Once the wording is edited by hand it stops following the fields
  const [edited, setEdited] = useState<{ subject: string; body: string } | null>(null)
  const firstSubject = filled.subjects[pick] ?? ''
  // A follow-up goes out as a reply to the first email's subject
  const { subject, body } = edited ?? (part < 0 ? { subject: firstSubject, body: filled.body } : { subject: firstSubject && `Re: ${firstSubject}`, body: filled.followUps[part].body })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [drafted, setDrafted] = useState(false)
  // The Gmail signature: added by default, read from Gmail on the first send (or straight away if Google's
  // permission is already in hand). undefined = not read yet, null = their Gmail has none.
  const [withSig, setWithSig] = useState(true)
  const [sig, setSig] = useState<string | null | undefined>(undefined)
  const [sigBusy, setSigBusy] = useState(false)
  useEffect(() => { if (gmailConnected()) loadSignature().then(setSig, () => undefined) }, [])
  const showSignature = async () => {
    setErr(null); setSigBusy(true)
    try { setSig(await loadSignature()) } catch (e) { setErr(e instanceof GmailError ? e.message : 'Your Gmail signature couldn\'t be read. Try again.') } finally { setSigBusy(false) }
  }

  const left = [...tokensIn(`${subject}\n${body}`).map(label), ...bracketsIn(`${subject}\n${body}`)]
  const blank = BUBBLES.filter((b) => !fields[b.token]?.trim()).map((b) => b.label)
  const problem = blank.length ? `Fill in ${blank.join(', ')}.` : !validEmail(to) ? 'Add the recipient\'s email address.' : !subject.trim() ? 'Add a subject.' : !body.trim() ? 'Write the email.' : left.length ? `Still to fill in: ${left.join(', ')}.` : null
  const email = { to, subject: subject.trim(), body: body.trim() }
  // Where no Gmail signature goes in (unticked, none set in Gmail, or a Gmail draft), the name signs the email instead
  const signedByName = () => ({ ...email, body: email.body.replace(SIGNATURE_MARK, `${a.user}, 1Oak Capital`) })
  const logged = (how: string) => a.logTouch(p.id, { kind: 'Emailed', outcome: '', note: `${how}: ${script.title}${part < 0 ? '' : ` (${sentence(filled.followUps[part].title)})`}. ${BUBBLES.map((b) => `${b.label}: ${fields[b.token]?.trim()}`).join(', ')}` })

  const send = async () => {
    setErr(null)
    setBusy(true)
    try {
      const signature = withSig ? await loadSignature() : null
      if (withSig) setSig(signature)
      await sendGmail(signature ? { ...email, signature } : signedByName())
      saveMine(a.user, fields)
      await logged('Sent from 1Oak')
      a.notify(`Email sent to ${to.trim()} from ${from}`)
      onClose()
    } catch (e) {
      setErr(e instanceof GmailError ? e.message : 'The email didn\'t send. Try again, or open it as a draft.')
    } finally {
      setBusy(false)
    }
  }
  const draft = () => {
    saveMine(a.user, fields)
    window.open(composeUrl(signedByName()), '_blank', 'noopener')
    setDrafted(true)
  }

  return (
    <Modal title={`Email ${p.company || p.name}`} onClose={onClose} wide>
      <p className="text-xs text-muted-foreground">From the script "{script.title}". It sends from <span className="font-medium text-foreground">{from || 'your 1Oak Gmail'}</span> and is logged on this prospect as an email.</p>

      {filled.followUps.length > 0 && (
        <div role="group" aria-label="Which part of the script to send" className="mt-4 flex flex-wrap gap-1.5">
          {[{ title: 'First email' }, ...filled.followUps].map((x, i) => (
            <button key={i} type="button" aria-pressed={part === i - 1} onClick={() => { setPart(i - 1); setEdited(null) }} className={cn('rounded-full border px-3 py-1.5 text-sm transition-colors', part === i - 1 ? 'border-primary bg-primary/15 font-medium text-primary' : 'text-muted-foreground hover:text-foreground')}>{i ? sentence(x.title) : x.title}</button>
          ))}
        </div>
      )}

      <div role="group" aria-label="Fill in for every email" className="mt-4 grid gap-3 sm:grid-cols-2">
        {BUBBLES.map((b) => {
          const value = fields[b.token] ?? '', offer = record[b.token]
          return (
            <div key={b.token}>
              <label className={cn('flex h-11 items-center gap-2 rounded-full border bg-background pl-4 pr-2 transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20', value.trim() ? 'border-input' : 'border-primary/70')}>
                <span className="shrink-0 text-xs font-medium text-muted-foreground">{b.label}</span>
                <input value={value} onChange={(e) => setFields({ ...fields, [b.token]: e.target.value })} placeholder={b.example} className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/50" />
              </label>
              {offer && value.trim() !== offer && <button type="button" onClick={() => setFields({ ...fields, [b.token]: offer })} className="ml-4 mt-1 max-w-full truncate text-xs text-primary hover:underline">Use "{offer}" from the record</button>}
            </div>
          )
        })}
      </div>
      {edited && <p className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">You've edited the wording, so the boxes above no longer change it.<Btn size="sm" variant="ghost" onClick={() => setEdited(null)}><RotateCcw />Start again from the script</Btn></p>}

      {needed.length > 0 && (
        <fieldset disabled={!!edited} className="mt-4 rounded-lg border p-4">
          <legend className="px-1 text-sm font-medium">Also needed for this script</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {needed.map((k) => (
              <label key={k} className="block">
                <span className={labelCls}>{label(k)}</span>
                <input value={fields[k] ?? ''} onChange={(e) => setFields({ ...fields, [k]: e.target.value })} className={cn(inputCls, !fields[k]?.trim() && 'border-primary/60')} />
                {FIELD_HINT[k] && <span className="mt-1 block text-xs text-muted-foreground">{FIELD_HINT[k]}{MINE.includes(k) && '. Remembered for next time'}</span>}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <div className="mt-4 grid gap-3">
        <label className="block"><span className={labelCls}>To</span><input type="email" value={to} onChange={(e) => setTo(e.target.value)} placeholder="name@firm.com" className={inputCls} /></label>
        <div>
          <label className="block"><span className={labelCls}>Subject</span><input value={subject} onChange={(e) => setEdited({ subject: e.target.value, body })} className={inputCls} /></label>
          {part < 0 && filled.subjects.length > 1 && (
            <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">This script offers {filled.subjects.length} subjects:
              {filled.subjects.map((t, i) => <button key={i} type="button" onClick={() => { setPick(i); if (edited) setEdited({ subject: t, body }) }} aria-pressed={subject === t} className={cn('max-w-full truncate rounded-full border px-2.5 py-0.5 transition-colors', subject === t ? 'border-primary bg-primary/15 text-primary' : 'hover:text-foreground')}>{t}</button>)}
            </p>
          )}
        </div>
        <label className="block"><span className={labelCls}>Email</span><textarea value={body} onChange={(e) => setEdited({ subject, body: e.target.value })} rows={12} className={cn(inputCls, 'h-auto py-2 leading-relaxed')} /></label>
      </div>
      <div className="mt-3 rounded-lg border p-3">
        <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={withSig} onChange={(e) => setWithSig(e.target.checked)} className="size-4 accent-[var(--primary)]" /><PenLine className="size-4 text-primary" />Add my Gmail signature</label>
        {withSig && (sig ? (
          <>
            <p className="mt-1 text-xs text-muted-foreground">It goes where {SIGNATURE_MARK} sits in the email, or above the closing footer if that line is removed.</p>
            {/* Rendered sandboxed: it is the person's own Gmail signature, shown exactly as Gmail will send it */}
            <iframe title="Your Gmail signature" sandbox="" srcDoc={`<body style="margin:8px;font:13px Arial,sans-serif;color:#222;background:#fff">${sig}</body>`} className="mt-2 h-28 w-full rounded-md border bg-white" />
          </>
        ) : sig === null ? (
          <p className="mt-1 text-xs text-muted-foreground">Your Gmail ({from}) has no signature set, so the email is signed with your name instead. Add one in Gmail under Settings, then Signature.</p>
        ) : (
          <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">Your signature is read from Gmail when you send, and placed where {SIGNATURE_MARK} sits.<Btn size="sm" variant="ghost" disabled={sigBusy} onClick={() => void showSignature()}>{sigBusy ? 'Reading…' : 'Preview it now'}</Btn></p>
        ))}
        {!withSig && <p className="mt-1 text-xs text-muted-foreground">Sent as plain text, signed with your name in place of {SIGNATURE_MARK}.</p>}
      </div>

      {err && <p role="alert" className="mt-3 rounded-lg border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-600 dark:text-red-300">{err}</p>}
      {drafted && (
        <p className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border bg-card px-4 py-3 text-sm">
          The draft opened in Gmail. Did you send it?
          <Btn size="sm" variant="primary" onClick={() => { void logged('Sent from a Gmail draft'); a.notify('Email logged'); onClose() }}>Yes, log it</Btn>
          <Btn size="sm" onClick={() => setDrafted(false)}>Not yet</Btn>
        </p>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
        {problem && <p className="mr-auto text-xs text-muted-foreground">{problem}</p>}
        <Btn onClick={onClose}>Cancel</Btn>
        <Btn disabled={!!problem || busy} onClick={draft} title="Opens Gmail with this email ready to send by hand"><ExternalLink />Open as a Gmail draft</Btn>
        <Btn variant="primary" disabled={!!problem || busy} onClick={() => void send()}><Send />{busy ? 'Sending…' : 'Send now'}</Btn>
      </div>
    </Modal>
  )
}
