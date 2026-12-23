import { describe, expect, it } from 'vitest'
import { enlaceInscripcion, enlaceWhatsapp, estadoPorMonto, filtrarInscripciones, ordenarTalleres, resumirInscripciones, tallerIdResolver, toInscripcionView, toTallerView } from './domain'
import { InscripcionManualInput, InscripcionSchema, TallerInput, TallerSchema } from './schema'

const taller = (o: Record<string, unknown> = {}) =>
  TallerSchema.parse({ id: 7, nombre: 'Arcilla + Flores', fecha: '2026-08-29T05:00:00.000Z', hora: '4:30pm', ubicacion: 'Hilton', precio: '120.00', moneda: 'PEN', es_para_ninos: false, activo: true, inscritos: '2', ...o })
const ins = (o: Record<string, unknown> = {}) =>
  InscripcionSchema.parse({
    id: 1, taller_id: 7, nombre: 'Ana Pérez', edad: 30, whatsapp: '987654321', acompanantes: [], created_at: '2026-08-01T15:00:00.000Z',
    estado_pago: 'pendiente', monto_pagado: '0.00', origen: 'formulario', taller_nombre: 'Arcilla + Flores', taller_fecha: '2026-08-29T05:00:00.000Z', taller_precio: '120.00', ...o,
  })

describe('estadoPorMonto', () => {
  it('deriva el estado del monto frente al precio', () => {
    expect(estadoPorMonto(0, 12000)).toBe('pendiente')
    expect(estadoPorMonto(5000, 12000)).toBe('parcial')
    expect(estadoPorMonto(12000, 12000)).toBe('completo')
    expect(estadoPorMonto(0, 0)).toBe('completo')
  })
})

describe('vistas', () => {
  it('calcula saldo y detecta estados legacy inconsistentes', () => {
    const v = toInscripcionView(ins({ monto_pagado: '50', estado_pago: 'completo' }), 7)
    expect(v.saldoCents).toBe(7000)
    expect(v.estado).toBe('parcial')
    expect(v.inconsistente).toBe(true)
    expect(v.taller.fechaYmd).toBe('2026-08-29')
  })
  it('empareja por nombre + fecha si el legacy no envía taller_id', () => {
    const resolver = tallerIdResolver([taller()])
    expect(resolver(ins({ taller_id: undefined }))).toBe(7)
    expect(resolver(ins({ taller_id: undefined, taller_nombre: 'Otro' }))).toBeNull()
  })
  it('agrega cobranza y asistentes por taller; próximos primero', () => {
    const vs = [toInscripcionView(ins({ monto_pagado: '120' }), 7), toInscripcionView(ins({ id: 2, acompanantes: ['Mamá'] }), 7)]
    const t = toTallerView(taller(), vs, '2026-08-20')
    expect(t).toMatchObject({ asistentes: 3, cobradoCents: 12000, porCobrarCents: 12000, pasado: false })
    const pasado = toTallerView(taller({ id: 8, fecha: '2026-08-01' }), [], '2026-08-20')
    const lejano = toTallerView(taller({ id: 9, fecha: '2026-09-30' }), [], '2026-08-20')
    expect(ordenarTalleres([pasado, lejano, t]).map((x) => x.id)).toEqual([7, 9, 8])
    expect(resumirInscripciones(vs)).toMatchObject({ total: 2, asistentes: 3, pendientes: 1 })
  })
  it('filtra por texto (sin tildes), taller y pago', () => {
    const vs = [toInscripcionView(ins(), 7), toInscripcionView(ins({ id: 2, nombre: 'Luis', acompanantes: ['Rosa Pérez'], monto_pagado: '120' }), 8)]
    expect(filtrarInscripciones(vs, { q: 'perez' }).length).toBe(2)
    expect(filtrarInscripciones(vs, { q: '', taller: 8 }).map((v) => v.id)).toEqual([2])
    expect(filtrarInscripciones(vs, { q: '', pago: 'pendiente' }).map((v) => v.id)).toEqual([1])
  })
})

describe('enlaces', () => {
  it('arma el enlace público y el de WhatsApp', () => {
    expect(enlaceInscripcion('https://x.pe/', 7)).toBe('https://x.pe/inscripcion?taller=7')
    expect(enlaceWhatsapp('987 654 321')).toBe('https://wa.me/51987654321')
    expect(enlaceWhatsapp('+51 987654321')).toBe('https://wa.me/51987654321')
    expect(enlaceWhatsapp('123')).toBeNull()
  })
})

describe('validación', () => {
  it('taller: limpia HTML y exige nombre y fecha', () => {
    const ok = TallerInput.parse({ nombre: '<b>Taller</b> Navidad', fecha: '2026-12-27', hora: '', ubicacion: '', precio: '95', es_para_ninos: 'on' })
    expect(ok).toMatchObject({ nombre: 'Taller Navidad', precio: 95, es_para_ninos: true, activo: false })
    expect(TallerInput.safeParse({ nombre: 'Ta', fecha: '', hora: '', ubicacion: '', precio: '-1' }).success).toBe(false)
  })
  it('inscripción manual: normaliza WhatsApp y descarta acompañantes vacíos', () => {
    const d = InscripcionManualInput.parse({ taller_id: '7', nombre: ' Ana ', edad: '8', whatsapp: '987-654-321', origen: 'x', acompanantes: ['', 'Mamá'] })
    expect(d).toMatchObject({ taller_id: 7, nombre: 'Ana', whatsapp: '987654321', origen: 'otro', acompanantes: ['Mamá'] })
    expect(InscripcionManualInput.safeParse({ taller_id: '7', nombre: 'Ana', edad: '0', whatsapp: '987654321', acompanantes: [] }).success).toBe(false)
  })
})
