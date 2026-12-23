import { describe, expect, it } from 'vitest'
import { getClientIp } from './client-ip'

const h = (init: Record<string, string>) => new Headers(init)

describe('getClientIp', () => {
  it('usa la ÚLTIMA IP de X-Forwarded-For (la que agrega el proxy de la plataforma)', () => {
    expect(getClientIp(h({ 'x-forwarded-for': '1.1.1.1, 203.0.113.7' }))).toBe('203.0.113.7')
  })

  it('ignora una IP inventada por el cliente al inicio de la cadena', () => {
    // El atacante envía "X-Forwarded-For: 9.9.9.9" para evadir el rate limit;
    // la plataforma agrega su IP real al final.
    expect(getClientIp(h({ 'x-forwarded-for': '9.9.9.9, 198.51.100.4' }))).toBe('198.51.100.4')
  })

  it('acepta IPv6', () => {
    expect(getClientIp(h({ 'x-forwarded-for': '2001:db8::1' }))).toBe('2001:db8::1')
  })

  it('rechaza valores que no son IP y cae a x-real-ip', () => {
    expect(getClientIp(h({ 'x-forwarded-for': '<script>', 'x-real-ip': '192.0.2.10' }))).toBe('192.0.2.10')
  })

  it('sin cabeceras devuelve loopback', () => {
    expect(getClientIp(h({}))).toBe('127.0.0.1')
  })
})
