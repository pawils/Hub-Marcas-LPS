import { describe, expect, it } from 'vitest'
import { erroresHoja, formDataHoja, normalizarNumeroHoja, validarEvidencia, type HojaInput } from './reclamaciones'

const base = {
  consumidor_nombre: 'Maria Torres',
  consumidor_tipo_doc: 'DNI',
  consumidor_num_doc: '71234567',
  consumidor_telefono: '987654321',
  consumidor_email: 'Maria@Correo.pe',
  consumidor_domicilio: 'Av. Larco 450, Trujillo',
  codigo_pedido_ref: 'dap-1226-0108',
  es_menor_edad: false,
  apoderado_nombre: 'ignorado',
  apoderado_documento: '',
  tipo_bien: 'producto',
  monto_reclamado: '',
  descripcion_bien: '1 taza',
  tipo_reclamacion: 'reclamo',
  detalle_reclamacion: 'Llego con el asa rota.',
  pedido_consumidor: 'Cambio de pieza',
  acepta_declaracion: true,
}

describe('erroresHoja', () => {
  it('acepta una hoja válida y normaliza', () => {
    const r = erroresHoja(base)
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.datos.consumidor_email).toBe('maria@correo.pe')
      expect(r.datos.codigo_pedido_ref).toBe('DAP-1226-0108')
    }
  })
  it('valida el documento según su tipo', () => {
    expect(erroresHoja({ ...base, consumidor_num_doc: '1234567' })).toMatchObject({ ok: false, errores: { consumidor_num_doc: 'El DNI tiene 8 dígitos.' } })
    expect(erroresHoja({ ...base, consumidor_tipo_doc: 'RUC', consumidor_num_doc: '20123456789' }).ok).toBe(true)
    expect(erroresHoja({ ...base, consumidor_tipo_doc: 'CE', consumidor_num_doc: 'ab-12345' }).ok).toBe(true)
  })
  it('muestra el error del documento junto con los demás', () => {
    const r = erroresHoja({ ...base, consumidor_nombre: '', consumidor_num_doc: '' })
    expect(r).toMatchObject({ ok: false, errores: { consumidor_nombre: expect.any(String), consumidor_num_doc: 'El DNI tiene 8 dígitos.' } })
  })
  it('acepta el formulario sin los campos ocultos del apoderado', () => {
    const sinApoderado: Record<string, unknown> = { ...base }
    delete sinApoderado.apoderado_nombre
    delete sinApoderado.apoderado_documento
    expect(erroresHoja(sinApoderado).ok).toBe(true)
  })
  it('exige apoderado solo para menores', () => {
    expect(erroresHoja({ ...base, es_menor_edad: true, apoderado_nombre: '' })).toMatchObject({ ok: false, errores: { apoderado_nombre: expect.any(String) } })
  })
  it('exige la declaración, el tipo y textos mínimos', () => {
    const r = erroresHoja({ ...base, acepta_declaracion: false, tipo_reclamacion: '', detalle_reclamacion: 'corto', monto_reclamado: '-3' })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(Object.keys(r.errores).sort()).toEqual(['acepta_declaracion', 'detalle_reclamacion', 'monto_reclamado', 'tipo_reclamacion'])
  })
})

describe('formDataHoja', () => {
  it('envía los campos del legacy y vacía el apoderado si no es menor', () => {
    const r = erroresHoja(base)
    if (!r.ok) throw new Error('inválida')
    const fd = formDataHoja(r.datos as HojaInput, null)
    expect(fd.get('es_menor_edad')).toBe('false')
    expect(fd.get('acepta_declaracion')).toBe('true')
    expect(fd.get('apoderado_nombre')).toBe('')
    expect(fd.get('monto_reclamado')).toBe('0')
    expect(fd.get('evidencia')).toBeNull()
  })
})

describe('auxiliares', () => {
  it('normaliza el número de hoja', () => {
    expect(normalizarNumeroHoja(' 1-2026 ')).toBe('000000001-2026')
    expect(normalizarNumeroHoja('000000012-2026')).toBe('000000012-2026')
    expect(normalizarNumeroHoja('7')).toBe('7')
    expect(normalizarNumeroHoja('abc')).toBeNull()
  })
  it('la evidencia es opcional pero acotada', () => {
    expect(validarEvidencia(null)).toBeNull()
    expect(validarEvidencia({ type: 'application/pdf', size: 10 })).toMatch(/imagen/)
    expect(validarEvidencia({ type: 'image/png', size: 6 * 1024 * 1024 })).toMatch(/5 MB/)
  })
})
