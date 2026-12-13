// Demo stand-in for REcap+'s Gmail sender. The demo has no Google sign-in, so sending directly is turned off;
// "Open in Gmail" (composeUrl) still works because it only opens a pre-filled Gmail draft.
export class GmailError extends Error {}

export const senderEmail = () => ''
export const gmailConnected = () => false
export async function loadSignature(): Promise<string | null> { return null }

export const SIGNATURE_MARK = '[Your Gmail signature]'
export const withoutSignatureMark = (body: string) => body.replace(new RegExp(`\\n*${SIGNATURE_MARK.replace(/[[\]]/g, '\\$&')}\\n*`), '\n\n').trim()

export type Email = { to: string; subject: string; body: string; signature?: string | null }
export const validEmail = (s: string) => /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(s.trim())

export async function sendGmail(email: Email): Promise<void> {
  if (!validEmail(email.to)) throw new GmailError('That recipient address doesn\'t look right. Check it and try again.')
  throw new GmailError('Sending from Gmail is turned off in the demo. Use "Open in Gmail" to send it as a draft instead.')
}

export const composeUrl = ({ to, subject, body }: Email) =>
  `https://mail.google.com/mail/?${new URLSearchParams({ view: 'cm', fs: '1', to: to.trim(), su: subject, body: withoutSignatureMark(body) })}`
