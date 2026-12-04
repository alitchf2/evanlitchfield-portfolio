import { describe, expect, it } from 'vitest'
import { acceptsPass, canReceiveMail, messageEmail, type Lookup } from './mail.ts'

const fail = (code: string) => Promise.reject(Object.assign(new Error(code), { code }))

function lookup(records: { mx?: string[] | string; a?: string[] | string; aaaa?: string[] | string }): Lookup {
  const answer = <T>(value: string[] | string | undefined, make: (entry: string) => T): Promise<T[]> =>
    typeof value === 'string' ? fail(value) : Promise.resolve((value ?? []).map(make))
  return {
    resolveMx: async () => answer(records.mx ?? 'ENODATA', (exchange) => ({ exchange, priority: 10 })),
    resolve4: async () => answer(records.a ?? 'ENODATA', (address) => address),
    resolve6: async () => answer(records.aaaa ?? 'ENODATA', (address) => address),
  }
}

describe('canReceiveMail', () => {
  it.each([
    ['a mail server', { mx: ['mx.example.com'] }, true],
    ['no mail server but an address', { a: ['192.0.2.1'] }, true],
    ['only an IPv6 address', { aaaa: ['2001:db8::1'] }, true],
    ['no such domain', { mx: 'ENOTFOUND' }, false],
    ['no records at all', {}, false],
    ['a declared "no mail" record', { mx: [''], a: ['192.0.2.1'] }, false],
    ['a DNS timeout', { mx: 'ETIMEOUT' }, true],
    ['a DNS server fault after no mail server', { a: 'ESERVFAIL' }, true],
  ])('%s', async (_name, records, expected) => {
    expect(await canReceiveMail(lookup(records), 'example.com')).toBe(expected)
  })
})

describe('acceptsPass', () => {
  const hosts = ['evanlitchfield.com', 'www.evanlitchfield.com']
  const pass = { success: true, hostname: 'evanlitchfield.com', action: 'contact' }

  it('accepts a pass from our pages for the contact form', () => {
    expect(acceptsPass(pass, hosts)).toBe(true)
    expect(acceptsPass({ ...pass, hostname: 'www.evanlitchfield.com' }, hosts)).toBe(true)
  })

  it.each([
    ['failed', { ...pass, success: false }],
    ['made on another site', { ...pass, hostname: 'evil.example' }],
    ['made for another form', { ...pass, action: 'login' }],
  ])('refuses one %s', (_name, result) => {
    expect(acceptsPass(result, hosts)).toBe(false)
  })
})

it('writes a plain email that says who to reply to', () => {
  const email = messageEmail({ name: 'Ann', email: 'ann@example.com', subject: 'Audition', message: 'Hi <b>' })
  expect(email.subject).toBe('Website message: Audition')
  expect(email.text).toContain('From: Ann <ann@example.com>')
  expect(email.text).toContain('Hi <b>')
})
