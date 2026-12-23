import { describe, expect, it } from 'vitest'
import { totales } from './carrito'

describe('totales del carrito', () => {
  it('suma piezas y total al precio completo; marca si hay preventa', () => {
    const t = totales([
      { slug: 'a', sku: '', nombre: 'A', precio: 65, reserva: 30, modalidad: 'reserva', cantidad: 2, imagen: '' },
      { slug: 'b', sku: '', nombre: 'B', precio: 49.9, reserva: 49.9, modalidad: 'compra_directa', cantidad: 1, imagen: '' },
    ])
    expect(t).toEqual({ piezas: 3, totalCents: 17990, hayPreventa: true })
  })
})
