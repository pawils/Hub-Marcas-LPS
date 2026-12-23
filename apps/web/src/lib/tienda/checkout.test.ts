import { describe, expect, it } from 'vitest'
import { DatosClienteSchema, itemsParaPedido, normalizarCarrito, resumenPago, validarVoucher, type ProductoCheckout } from './checkout'
import type { ItemCarrito } from './schema'

const prod = (o: Partial<ProductoCheckout>): ProductoCheckout => ({
  slug: 'x', sku: '1', nombre: 'X', precioCents: 6500, preventa: false, aPedido: false, agotado: false, stock: 5, fechaEntrega: null, imagen: '/imagenes/x.jpg', ...o,
})
const item = (o: Partial<ItemCarrito>): ItemCarrito => ({ slug: 'x', sku: '1', nombre: 'X', precio: 65, reserva: 65, modalidad: 'compra_directa', cantidad: 1, imagen: '', ...o })

const catalogo = new Map(
  [
    prod({ slug: 'taza', nombre: 'Taza', precioCents: 5900, stock: 2 }),
    prod({ slug: 'navidad', nombre: 'Navidad', precioCents: 5490, preventa: true, stock: 0, fechaEntrega: '2027-01-10' }),
    prod({ slug: 'rapunzel', nombre: 'Rapunzel', precioCents: 9500, preventa: true, stock: 0, fechaEntrega: '2027-01-20' }),
    prod({ slug: 'plato', nombre: 'Plato', agotado: true, stock: 0 }),
    prod({ slug: 'feliz', nombre: 'Feliz', precioCents: 5490, stock: 2 }),
  ].map((p) => [p.slug, p]),
)

describe('normalizar carrito contra el catálogo', () => {
  it('quita lo que ya no se vende, ajusta stock y avisa cambios de precio', () => {
    const r = normalizarCarrito(
      [item({ slug: 'taza', precio: 59, cantidad: 4 }), item({ slug: 'plato', nombre: 'Plato' }), item({ slug: 'borrado', nombre: 'Borrado' }), item({ slug: 'navidad', precio: 59.9, modalidad: 'reserva', reserva: 30 })],
      catalogo,
    )
    expect(r.lineas.map((l) => [l.producto.slug, l.cantidad])).toEqual([['taza', 2], ['navidad', 1]])
    expect(r.avisos.map((a) => a.tipo).sort()).toEqual(['agotado', 'cantidad', 'no-disponible', 'precio'])
    expect(r.carrito[1]).toMatchObject({ slug: 'navidad', precio: 54.9, reserva: 30, modalidad: 'reserva' })
  })
  it('un ítem que el legacy guardó como reserva pero el servidor cobra completo pasa a compra directa', () => {
    const r = normalizarCarrito([item({ slug: 'feliz', precio: 54.9, reserva: 30, modalidad: 'reserva' })], catalogo)
    expect(r.carrito[0]).toMatchObject({ modalidad: 'compra_directa', reserva: 54.9 })
    expect(r.avisos).toEqual([])
  })
  it('junta slugs repetidos', () => {
    expect(normalizarCarrito([item({ slug: 'navidad', precio: 54.9 }), item({ slug: 'NAVIDAD', precio: 54.9, cantidad: 2 })], catalogo).lineas[0].cantidad).toBe(3)
  })
})

describe('pago: 100 % por defecto, reserva opcional', () => {
  const { lineas } = normalizarCarrito([item({ slug: 'taza', precio: 59 }), item({ slug: 'navidad', precio: 54.9, cantidad: 2 }), item({ slug: 'rapunzel', precio: 95 })], catalogo)
  it('completo: todo hoy, sin saldo', () => {
    expect(resumenPago(lineas, 'completo')).toMatchObject({ piezas: 4, totalCents: 26380, hoyCents: 26380, saldoCents: 0, hayPreventa: true, mixto: true, entregaPreventa: '2027-01-20' })
  })
  it('reserva: S/ 30 por pieza en preventa; lo que está en stock se paga completo', () => {
    expect(resumenPago(lineas, 'reserva')).toMatchObject({ hoyCents: 5900 + 3 * 3000, saldoCents: 26380 - 14900 })
  })
  it('ítems para el legacy: la modalidad sigue al modo elegido', () => {
    expect(itemsParaPedido(lineas, 'completo').every((i) => i.modalidad === 'compra_directa' && i.reserva === i.precio)).toBe(true)
    expect(itemsParaPedido(lineas, 'reserva').map((i) => [i.slug, i.modalidad, i.reserva])).toEqual([
      ['taza', 'compra_directa', 59],
      ['navidad', 'reserva', 30],
      ['rapunzel', 'reserva', 30],
    ])
  })
})

describe('datos del cliente y voucher', () => {
  const base = { nombre: '  Ana   Pérez ', dni: '7306-0316', whatsapp: '+51 929 938 466', tipo_entrega: 'local', sede_shalom: '', direccion_adicional: '' }
  it('normaliza nombre, DNI y celular (+51)', () => {
    expect(DatosClienteSchema.parse(base)).toMatchObject({ nombre: 'Ana Pérez', dni: '73060316', whatsapp: '929938466' })
  })
  it('envío a provincia exige agencia y sede', () => {
    const r = DatosClienteSchema.safeParse({ ...base, tipo_entrega: 'provincia' })
    expect(r.success).toBe(false)
    expect(r.error?.issues[0].path).toEqual(['sede_shalom'])
  })
  it('rechaza celular que no es móvil peruano y DNI corto', () => {
    const r = DatosClienteSchema.safeParse({ ...base, dni: '123', whatsapp: '4441234' })
    expect(r.error?.issues.map((i) => i.path[0]).sort()).toEqual(['dni', 'whatsapp'])
  })
  it('voucher: imagen hasta 5 MB', () => {
    expect(validarVoucher(null)).toMatch(/Adjunta/)
    expect(validarVoucher({ type: 'application/pdf', size: 100 })).toMatch(/JPG/)
    expect(validarVoucher({ type: 'image/png', size: 6 * 1024 * 1024 })).toMatch(/5 MB/)
    expect(validarVoucher({ type: 'image/jpeg', size: 300_000 })).toBeNull()
  })
})
