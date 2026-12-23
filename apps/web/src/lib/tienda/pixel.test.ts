import { afterEach, describe, expect, it, vi } from 'vitest'
import { cookiesMeta, pixelReal } from './pixel'

describe('píxel de Meta', () => {
  afterEach(() => vi.unstubAllEnvs())
  it('solo es real en el dominio de producción', () => {
    expect(pixelReal('artesanitas.lospilares.pe')).toBe(true)
    expect(pixelReal('localhost')).toBe(false)
    expect(pixelReal('staging.lospilares.pe')).toBe(false)
    vi.stubEnv('NEXT_PUBLIC_META_PIXEL_FORZAR', '1')
    expect(pixelReal('localhost')).toBe(true)
  })
  it('lee _fbp y _fbc válidos e ignora basura', () => {
    expect(cookiesMeta('a=1; _fbp=fb.1.1700000000000.123456789; _fbc=fb.1.1700000000000.IwAR-abc_1')).toEqual({ fbp: 'fb.1.1700000000000.123456789', fbc: 'fb.1.1700000000000.IwAR-abc_1' })
    expect(cookiesMeta('_fbp=<script>; _fbc=')).toEqual({})
  })
})
