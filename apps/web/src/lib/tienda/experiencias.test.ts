import { describe, expect, it } from 'vitest'
import type { ProductoTienda } from './domain'
import { aTallerPublico, esRapunzel, filtrarRapunzel, formDataInscripcion, parseVistaRapunzel, resolverProductoPedido, validarInscripcion, type TallerPublico } from './experiencias'

const prod = (o: Partial<ProductoTienda>): ProductoTienda => ({
  id: 1, slug: 'x', nombre: 'X', descripcion: null, sku: null, precioCents: 6500, precioRegularCents: null, etiquetaPromo: null, stock: 3,
  preventa: false, aPedido: false, agotado: false, fechaEntrega: null, categoria: 'tazas', linea: null, coleccion: null, imagenes: ['/i.jpg'], conFoto: true,
  detalles: { medidas: null, color: null, caracteristicas: null }, creadoEn: '2026-01-01', ...o,
}) as ProductoTienda

const catalogo = [
  prod({ slug: 'taza-rapunzel-morada-sin-plato', nombre: 'Taza Rapunzel Morada', coleccion: 'Rapunzel' }),
  prod({ slug: 'taza-rapunzel-palo-rosa-plato', nombre: 'Taza Rapunzel Palo Rosa con plato', preventa: true, stock: 0 }),
  prod({ slug: 'taza-muneco-de-nieve', nombre: 'Taza Muñeco de Nieve', preventa: true, stock: 0 }),
  prod({ slug: 'taza-stich', nombre: 'Taza Stich', agotado: true, stock: 0 }),
  prod({ slug: 'plato-girasol', nombre: 'Plato Girasol' }),
]

describe('/pedido?producto=', () => {
  it('resuelve slugs, alias y tildes', () => {
    expect(resolverProductoPedido('taza-muneco-de-nieve', catalogo)?.slug).toBe('taza-muneco-de-nieve')
    expect(resolverProductoPedido('Muñeco-de-Nieve', catalogo)?.slug).toBe('taza-muneco-de-nieve')
    expect(resolverProductoPedido('rapunzel', catalogo)?.slug).toBe('taza-rapunzel-morada-sin-plato')
  })
  it('ignora agotados, vacíos y desconocidos', () => {
    expect(resolverProductoPedido('stich', catalogo)).toBeNull()
    expect(resolverProductoPedido('', catalogo)).toBeNull()
    expect(resolverProductoPedido('no-existe', catalogo)).toBeNull()
  })
})

describe('Rapunzel', () => {
  it('reconoce la colección y filtra por vista', () => {
    const rap = catalogo.filter(esRapunzel)
    expect(rap.map((p) => p.slug)).toEqual(['taza-rapunzel-morada-sin-plato', 'taza-rapunzel-palo-rosa-plato'])
    expect(filtrarRapunzel(rap, 'stock').map((p) => p.slug)).toEqual(['taza-rapunzel-morada-sin-plato'])
    expect(filtrarRapunzel(rap, 'plato').map((p) => p.slug)).toEqual(['taza-rapunzel-palo-rosa-plato'])
    expect(filtrarRapunzel(rap, 'preventa').map((p) => p.slug)).toEqual(['taza-rapunzel-palo-rosa-plato'])
    expect(parseVistaRapunzel(['plato'])).toBe('plato')
    expect(parseVistaRapunzel('otra')).toBe('todos')
  })
})

describe('inscripción a talleres', () => {
  const adultos: TallerPublico = aTallerPublico({ id: 4, nombre: ' Arcilla + Flores ', fecha: '2027-01-10T00:00:00.000Z', hora: '16:00:00', ubicacion: 'Taller', precio: 129, moneda: 'PEN', es_para_ninos: false })
  const ninos: TallerPublico = { ...adultos, id: 5, paraNinos: true }
  const foto = { type: 'image/jpeg', size: 1000 }
  const base = { taller_id: '4', nombre: 'Ana Perez', edad: '28', whatsapp: '+51 987 654 321', acompanantes: ['  '] }

  it('normaliza el taller público', () => {
    expect(adultos).toEqual({ id: 4, nombre: 'Arcilla + Flores', fecha: '2027-01-10', hora: '16:00', ubicacion: 'Taller', precioCents: 12900, paraNinos: false })
  })
  it('acepta una inscripción válida y limpia el celular', () => {
    const r = validarInscripcion(base, adultos, foto)
    expect(r).toMatchObject({ ok: true, datos: { taller_id: 4, edad: 28, whatsapp: '987654321', acompanantes: [] } })
  })
  it('pide acompañante en talleres para niños y la captura siempre', () => {
    const r = validarInscripcion({ ...base, taller_id: '5' }, ninos, null)
    expect(r).toMatchObject({ ok: false, errores: { acompanantes: expect.any(String), comprobante: expect.any(String) } })
  })
  it('pide el acompañante aunque haya otros errores', () => {
    const r = validarInscripcion({ ...base, taller_id: '5', nombre: '' }, ninos, foto)
    expect(r).toMatchObject({ ok: false, errores: { nombre: expect.any(String), acompanantes: expect.any(String) } })
  })
  it('marca todos los campos inválidos a la vez', () => {
    const r = validarInscripcion({ taller_id: '', nombre: 'A', edad: '0', whatsapp: '12', acompanantes: [] }, undefined, { type: 'application/pdf', size: 10 })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(Object.keys(r.errores).sort()).toEqual(['comprobante', 'edad', 'nombre', 'taller_id', 'whatsapp'])
  })
  it('envía el mismo multipart que el legacy', () => {
    const r = validarInscripcion({ ...base, taller_id: '5', acompanantes: ['Rosa', 'Luis'] }, ninos, foto)
    if (!r.ok) throw new Error('inválida')
    const fd = formDataInscripcion(r.datos, new File(['x'], 'v.jpg', { type: 'image/jpeg' }))
    expect(fd.getAll('acompanantes')).toEqual(['Rosa', 'Luis'])
    expect(fd.get('whatsapp')).toBe('987654321')
    expect(fd.get('comprobante')).toBeInstanceOf(File)
  })
})
