import { describe, expect, it } from 'vitest'
import { diasHabilesRestantes, domingoPascua, esDiaHabil, fechaLimite, parseFechaLegacy } from './plazos'
import { filtrarReclamos, resumirReclamos, toReclamoView } from './domain'
import { HojaSchema, ProveedorInput, RespuestaInput } from './schema'

describe('calendario legal', () => {
  it('Domingo de Pascua', () => {
    expect(domingoPascua(2026)).toBe('2026-04-05')
    expect(domingoPascua(2027)).toBe('2027-03-28')
  })

  it('fines de semana, feriados fijos y Semana Santa no son hábiles', () => {
    expect(esDiaHabil('2026-12-26')).toBe(false) // sábado
    expect(esDiaHabil('2026-12-08')).toBe(false) // Inmaculada Concepción
    expect(esDiaHabil('2026-12-25')).toBe(false)
    expect(esDiaHabil('2027-03-25')).toBe(false) // Jueves Santo
    expect(esDiaHabil('2027-03-26')).toBe(false) // Viernes Santo
    expect(esDiaHabil('2026-12-23')).toBe(true)
  })

  it('15 días hábiles desde el día siguiente a la presentación', () => {
    expect(fechaLimite('2026-11-28')).toBe('2026-12-22') // salta 8 y 9 de diciembre
    expect(fechaLimite('2026-12-22')).toBe('2027-01-14') // salta 25-dic y 1-ene
    expect(fechaLimite('2027-03-18')).toBe('2027-04-12') // salta Semana Santa
  })

  it('días hábiles restantes o de atraso', () => {
    expect(diasHabilesRestantes('2026-12-30', '2026-12-23')).toBe(4) // 24, 28, 29, 30
    expect(diasHabilesRestantes('2026-12-23', '2026-12-23')).toBe(0)
    expect(diasHabilesRestantes('2026-12-22', '2026-12-23')).toBe(-1)
    expect(diasHabilesRestantes('2026-12-18', '2026-12-23')).toBe(-3) // 21, 22, 23
  })

  it('interpreta la fecha rota del legacy ("Fri Jan 15") infiriendo el año', () => {
    expect(parseFechaLegacy('Fri Jan 15', '2026-12-22')).toBe('2027-01-15')
    expect(parseFechaLegacy('Tue Dec 22', '2026-11-28')).toBe('2026-12-22')
    expect(parseFechaLegacy('2026-12-22', '2026-11-28')).toBe('2026-12-22')
    expect(parseFechaLegacy('basura', '2026-11-28')).toBeNull()
  })
})

const hoja = (over: Record<string, unknown> = {}) =>
  HojaSchema.parse({ id: 1, numero_hoja: '000000001-2026', consumidor_nombre: 'Ana', tipo_reclamacion: 'reclamo', estado: 'pendiente', created_at: '2026-11-28T15:00:00Z', ...over })

describe('vista de reclamos', () => {
  const HOY = '2026-12-23'

  it('vencido cuando pasó el límite y no hay respuesta', () => {
    const r = toReclamoView(hoja({ fecha_limite_respuesta: 'Tue Dec 22' }), HOY)
    expect(r).toMatchObject({ limiteYmd: '2026-12-22', dias: -1, plazo: 'vencido', aTiempo: null })
  })

  it('ante discrepancia usa el límite más temprano', () => {
    expect(toReclamoView(hoja({ created_at: '2026-12-05T21:30:00Z', fecha_limite_respuesta: 'Tue Dec 29' }), HOY).limiteYmd).toBe('2026-12-29')
    expect(toReclamoView(hoja({ created_at: '2026-12-05T21:30:00Z', fecha_limite_respuesta: 'Fri Jan 15' }), HOY).limiteYmd).toBe('2026-12-30')
  })

  it('la presentación se fecha en hora de Lima', () => {
    // 23:30 del 27-nov en Lima = 04:30 UTC del 28-nov
    expect(toReclamoView(hoja({ created_at: '2026-11-28T04:30:00Z' }), HOY).presentadoYmd).toBe('2026-11-27')
  })

  it('mide el cumplimiento del plazo en respuestas', () => {
    const items = [
      toReclamoView(hoja({ id: 1, estado: 'respondido', fecha_respuesta: '2026-12-10T15:00:00Z' }), HOY),
      toReclamoView(hoja({ id: 2, estado: 'respondido', fecha_respuesta: '2026-12-23T15:00:00Z' }), HOY),
      toReclamoView(hoja({ id: 3, created_at: '2026-12-22T14:00:00Z' }), HOY),
    ]
    expect(items.map((i) => i.aTiempo)).toEqual([true, false, null])
    expect(resumirReclamos(items)).toMatchObject({ total: 3, abiertos: 1, respondidos: 2, cumplimientoPct: 50, vencidos: 0 })
  })

  it('ordena los abiertos por urgencia y busca por documento o pedido', () => {
    const items = [
      toReclamoView(hoja({ id: 1, created_at: '2026-12-22T14:00:00Z', codigo_pedido_ref: 'DAP-2612-0130' }), HOY),
      toReclamoView(hoja({ id: 2 }), HOY),
    ]
    expect(filtrarReclamos(items, { q: '', vista: 'abiertos' }).map((r) => r.hoja.id)).toEqual([2, 1])
    expect(filtrarReclamos(items, { q: '0130', vista: 'todos' }).map((r) => r.hoja.id)).toEqual([1])
  })
})

describe('validación', () => {
  it('la respuesta exige confirmación, texto suficiente y sin HTML', () => {
    const texto = 'Le enviaremos una taza nueva sin costo y reforzaremos el embalaje.'
    expect(RespuestaInput.safeParse({ id: '1', respuesta: texto }).success).toBe(false)
    expect(RespuestaInput.safeParse({ id: '1', respuesta: 'Ok.', confirmar: 'si' }).success).toBe(false)
    expect(RespuestaInput.parse({ id: '1', respuesta: `<b>${texto}</b>`, confirmar: 'si' }).respuesta).toBe(texto)
  })

  it('RUC de 11 dígitos u omitido', () => {
    const base = { razon_social: 'DECORACIONES ARTESANITAS PERU SAC', direccion_fiscal: 'Trujillo, La Libertad', email_notif: '' }
    expect(ProveedorInput.safeParse({ ...base, ruc: '20609922649' }).success).toBe(true)
    expect(ProveedorInput.safeParse({ ...base, ruc: '123' }).success).toBe(false)
  })
})
