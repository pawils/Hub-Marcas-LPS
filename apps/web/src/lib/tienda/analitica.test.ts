import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cookiesMeta, iniciarAnalitica, medicionReal, medir, META_PIXEL_ID } from './analitica'

describe('medición', () => {
  afterEach(() => vi.unstubAllEnvs())
  it('solo es real en el dominio de producción', () => {
    expect(medicionReal('artesanitas.lospilares.pe')).toBe(true)
    expect(medicionReal('localhost')).toBe(false)
    expect(medicionReal('lospilares.pe')).toBe(false)
    vi.stubEnv('NEXT_PUBLIC_ANALITICA_FORZAR', '1')
    expect(medicionReal('localhost')).toBe(true)
  })
  it('usa solo el píxel de Artesanitas', () => {
    expect(META_PIXEL_ID).toBe('851775257895823')
  })
  it('lee _fbp y _fbc válidos e ignora basura', () => {
    expect(cookiesMeta('a=1; _fbp=fb.1.1700000000000.123456789; _fbc=fb.1.1700000000000.IwAR-abc_1')).toEqual({ fbp: 'fb.1.1700000000000.123456789', fbc: 'fb.1.1700000000000.IwAR-abc_1' })
    expect(cookiesMeta('_fbp=<script>; _fbc=%E0%A4%A')).toEqual({})
  })
})

describe('eventos (modo prueba)', () => {
  const store = new Map<string, string>()
  beforeEach(() => {
    store.clear()
    vi.stubGlobal('window', { location: { hostname: 'localhost', href: 'http://localhost/x' } })
    vi.stubGlobal('document', { title: 'T' })
    vi.stubGlobal('sessionStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) })
    vi.spyOn(console, 'info').mockImplementation(() => undefined)
    iniciarAnalitica()
  })
  afterEach(() => vi.unstubAllGlobals())

  it('inicia un solo píxel y GA sin page_view automático', () => {
    const log = window.__analiticaLog!
    expect(log.filter((e) => e[0] === 'meta' && e[1] === 'init')).toEqual([['meta', 'init', '851775257895823']])
    expect(log).toContainEqual(['ga', 'config', 'G-PRUEBA', { send_page_view: false }])
  })
  it('la compra va a Meta (eventID) y GA (transaction_id) una sola vez', () => {
    const items = [{ slug: 'taza', nombre: 'Taza', precioSoles: 59, cantidad: 2 }]
    medir.compra('DAP-1226-0001', 118, items)
    medir.compra('DAP-1226-0001', 118, items)
    const compras = window.__analiticaLog!.filter((e) => e[2] === 'Purchase' || e[2] === 'purchase')
    expect(compras).toHaveLength(2)
    expect(compras[0]).toEqual(['meta', 'track', 'Purchase', { value: 118, currency: 'PEN', content_ids: ['taza'], content_type: 'product' }, { eventID: 'DAP-1226-0001' }])
    expect(compras[1]).toMatchObject(['ga', 'event', 'purchase', { transaction_id: 'DAP-1226-0001', value: 118, items: [{ item_id: 'taza', price: 59, quantity: 2 }] }])
  })
})
