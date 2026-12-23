import { describe, expect, it } from 'vitest'
import type { PedidoView } from '@/lib/pedidos/domain'
import { agrupar, expandirVentas, porProducto, rangos, rangoSerie, rentabilidad, repartir, resumir, serieMensual, type ProductoCosto } from './domain'

const prod = (id: number, costo: number | null, linea = 'Vajilla', coleccion = 'Navidad'): ProductoCosto => ({ id, nombre: `P${id}`, linea, coleccion, costoUnitCents: costo, precioCents: 5000 })
const catalogo = new Map([prod(1, 2000), prod(2, null, 'Kits', 'General')].map((p) => [p.id, p]))

function pedido(id: number, ymd: string, lineas: [number | null, number, number][], o: Partial<PedidoView> = {}): PedidoView {
  const ls = lineas.map(([productoId, cantidad, unit], i) => ({ key: String(i), productoId, nombre: productoId ? `P${productoId}` : 'Viejo', cantidad, precioUnitCents: unit, subtotalCents: unit * cantidad }))
  const productosCents = ls.reduce((n, l) => n + l.subtotalCents, 0)
  return {
    id,
    estado: 'reservado',
    fechaCompraYmd: ymd,
    lineas: ls,
    costoArtesanoCents: null,
    totales: { productosCents, totalCents: productosCents, pagadoCents: productosCents / 2, saldoCents: productosCents / 2 },
    ...o,
  } as unknown as PedidoView
}

describe('rangos', () => {
  it('mes en curso se compara con el mismo tramo del mes anterior', () => {
    expect(rangos('mes', '2026-12-23')).toEqual({ actual: { desde: '2026-12-01', hasta: '2026-12-23' }, anterior: { desde: '2026-11-01', hasta: '2026-11-23' } })
    // 31 de marzo → febrero se acota a su último día.
    expect(rangos('mes', '2027-03-31').anterior).toEqual({ desde: '2027-02-01', hasta: '2027-02-28' })
  })
  it('mes anterior, 90 días, año y todo', () => {
    expect(rangos('mes-anterior', '2026-12-23').actual).toEqual({ desde: '2026-11-01', hasta: '2026-11-30' })
    expect(rangos('90d', '2026-12-23').actual).toEqual({ desde: '2026-09-25', hasta: '2026-12-23' })
    expect(rangos('90d', '2026-12-23').anterior).toEqual({ desde: '2026-06-27', hasta: '2026-09-24' })
    expect(rangos('anio', '2026-12-23').anterior).toEqual({ desde: '2025-01-01', hasta: '2025-12-23' })
    expect(rangos('todo', '2026-12-23')).toEqual({ actual: { desde: null, hasta: null }, anterior: null })
  })
  it('un período de un mes se grafica con 5 meses de contexto', () => {
    expect(rangoSerie({ desde: '2026-12-01', hasta: '2026-12-23' })).toEqual({ desde: '2026-07-01', hasta: '2026-12-23' })
  })
})

describe('repartir', () => {
  it('reparte sin perder céntimos', () => {
    expect(repartir(1000, [1, 1, 1])).toEqual([333, 333, 334])
    expect(repartir(500, [0, 0])).toEqual([0, 500])
  })
})

describe('rentabilidad', () => {
  const pedidos = [
    pedido(1, '2026-12-05', [[1, 2, 5000]]), // 100 soles, costo 40
    pedido(2, '2026-12-10', [[2, 1, 3000], [1, 1, 5000]]), // 30 sin costo + 50 con costo 20
    pedido(3, '2026-12-12', [[1, 1, 5000]], { estado: 'cancelado' } as Partial<PedidoView>),
    pedido(4, '2026-11-20', [[1, 1, 5000]]),
  ]
  const r = { desde: '2026-12-01', hasta: '2026-12-23' }
  const ventas = expandirVentas(pedidos, catalogo, r)

  it('excluye cancelados y fuera de rango; costo desconocido no cuenta como cero', () => {
    expect(ventas).toHaveLength(3)
    const t = rentabilidad(ventas)
    expect(t).toMatchObject({ ventasCents: 18000, ventasConCostoCents: 15000, costoCents: 6000, margenCents: 9000, margenPct: 60, coberturaPct: 83 })
  })
  it('usa el costo registrado en el pedido cuando existe, repartido por venta', () => {
    const v = expandirVentas([pedido(9, '2026-12-01', [[2, 1, 3000], [1, 1, 1000]], { costoArtesanoCents: 2000 })], catalogo, r)
    expect(v.map((x) => x.costoCents)).toEqual([1500, 500])
  })
  it('sin ningún costo, el margen es null (no 100 %)', () => {
    const v = expandirVentas([pedido(9, '2026-12-01', [[2, 1, 3000]])], catalogo, r)
    expect(rentabilidad(v)).toMatchObject({ margenCents: null, margenPct: null, coberturaPct: 0 })
  })
  it('agrupa por línea y por producto', () => {
    const g = agrupar(ventas, 'linea')
    expect(g.map((x) => [x.nombre, x.ventasCents, x.pedidos, x.participacionPct])).toEqual([
      ['Vajilla', 15000, 2, 83.3],
      ['Kits', 3000, 1, 16.7],
    ])
    const ps = porProducto(ventas)
    expect(ps.map((p) => [p.productoId, p.unidades, p.sinCosto])).toEqual([
      [1, 3, false],
      [2, 1, true],
    ])
  })
  it('resumen con ticket, cobranza y variación', () => {
    const prev = expandirVentas(pedidos, catalogo, { desde: '2026-11-01', hasta: '2026-11-23' })
    const s = resumir(pedidos, ventas, prev, r)
    expect(s).toMatchObject({ pedidos: 2, ticketCents: 9000, cobradoCents: 9000, porCobrarCents: 9000, ventasAnteriorCents: 5000, variacionPct: 260 })
  })
  it('serie mensual continua con meses vacíos', () => {
    const s = serieMensual(expandirVentas(pedidos, catalogo, { desde: null, hasta: null }), { desde: null, hasta: null }, '2027-01-02')
    expect(s.map((m) => [m.ym, m.ventasCents])).toEqual([
      ['2026-11', 5000],
      ['2026-12', 18000],
      ['2027-01', 0],
    ])
  })
})
