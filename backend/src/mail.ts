import type { MxRecord } from 'node:dns'
import type { ContactForm } from '../../src/shared/content/contact.ts'

/** The DNS lookups the mail check needs, so it can be tested without a network. */
export interface Lookup {
  resolveMx(domain: string): Promise<MxRecord[]>
  resolve4(domain: string): Promise<string[]>
  resolve6(domain: string): Promise<string[]>
}

const codeOf = (error: unknown) => (error as { code?: string } | null)?.code
// The domain or record certainly doesn't exist. Anything else is a DNS fault.
const missing = (error: unknown) => ['ENOTFOUND', 'ENODATA'].includes(codeOf(error) ?? '')

/**
 * Whether a domain can receive email: it has a mail server, or failing that an
 * address, which mail servers also try. A lookup that fails for any other reason
 * counts as yes, so a DNS outage never blocks a real message.
 */
export async function canReceiveMail(lookup: Lookup, domain: string): Promise<boolean> {
  try {
    const servers = await lookup.resolveMx(domain)
    // A lone "." server means the domain has declared that it takes no mail.
    if (servers.length > 0) return servers.some((server) => server.exchange !== '' && server.exchange !== '.')
  } catch (error) {
    if (codeOf(error) === 'ENOTFOUND') return false
    if (!missing(error)) return true
  }
  for (const resolve of [lookup.resolve4, lookup.resolve6]) {
    try {
      if ((await resolve.call(lookup, domain)).length > 0) return true
    } catch (error) {
      if (!missing(error)) return true
    }
  }
  return false
}

export interface TurnstileResult {
  success: boolean
  hostname?: string
  action?: string
}

/** A pass counts only if it was made on one of our pages, for the contact form. */
export function acceptsPass(result: TurnstileResult, hostnames: string[]): boolean {
  return result.success && hostnames.includes(result.hostname ?? '') && result.action === 'contact'
}

/** The email Evan receives. Plain text, so nothing a visitor types can run. */
export function messageEmail(message: Omit<ContactForm, 'token'>) {
  return {
    subject: `Website message: ${message.subject}`,
    text: [
      `From: ${message.name} <${message.email}>`,
      `Subject: ${message.subject}`,
      '',
      message.message,
      '',
      '---',
      'Sent from the contact page on evanlitchfield.com. Reply to this email to answer them.',
    ].join('\n'),
  }
}
