import { describe, expect, it } from 'vitest'
import { totales } from './carrito'

describe('totales del carrito', () => {
  it('carrito mixto: entrega inmediata (checkout) y preventa (reserva) por separado', () => {
    const t = totales([
      { slug: 'a', sku: '', nombre: 'A', precio: 65, reserva: 30, modalidad: 'reserva', cantidad: 2, imagen: '' },
      { slug: 'b', sku: '', nombre: 'B', precio: 49.9, reserva: 49.9, modalidad: 'compra_directa', cantidad: 1, imagen: '' },
    ])
    expect(t).toEqual({ piezas: 3, totalCents: 17990, directoCents: 4990, reservaTotalCents: 13000, reservaHoyCents: 6000, saldoCents: 7000, mixto: true, destino: '/checkout' })
  })
  it('solo reservas → formulario de preventa', () => {
    expect(totales([{ slug: 'a', sku: '', nombre: 'A', precio: 65, reserva: 30, modalidad: 'reserva', cantidad: 1, imagen: '' }]).destino).toBe('/pedido')
  })
})
