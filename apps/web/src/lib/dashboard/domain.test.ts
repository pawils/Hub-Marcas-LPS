import { describe, expect, it } from 'vitest'
import type { ItemInventario } from '@/lib/inventario/domain'
import type { PedidoView } from '@/lib/pedidos/domain'
import type { ItemPim } from '@/lib/pim/domain'
import { alertas, comparativoMes, embudo, entregasVencidas, proximasEntregas, proximosTalleres, sumarDias, ventasPorMes } from './domain'
import { HojaSchema } from '@/lib/reclamaciones/schema'
import { toReclamoView } from '@/lib/reclamaciones/domain'
import { TallerSchema } from './schema'

function pedido(over: Partial<PedidoView> & { total?: number } = {}): PedidoView {
  const { total = 100, ...rest } = over
  return {
    id: 1,
    codigo: 'DAP-2612-0001',
    fechaCompra: '2026-12-10T15:00:00Z',
    fechaCompraYmd: '2026-12-10',
    fechaComprometida: null,
    fechaDespacho: null,
    fechaEntregado: null,
    estado: 'reservado',
    archivado: false,
    alertaCobranza: null,
    voucher: { estado: 'verificado', operacion: null, montoDetectadoCents: null, entidad: null, tieneComprobante: true },
    totales: { productosCents: total * 100, totalCents: total * 100, pagadoCents: 0, saldoCents: total * 100, reservaCents: 0, flete: 'destino', envioCobradoCents: 0 },
    ...rest,
  } as PedidoView
}

const HOY = '2026-12-23'

describe('fechas', () => {
  it('suma días cruzando meses y años', () => {
    expect(sumarDias('2026-12-28', 7)).toBe('2027-01-04')
  })
})

describe('ventas', () => {
  it('agrupa por mes de compra, excluye cancelados y rellena meses vacíos', () => {
    const meses = ventasPorMes(
      [pedido({ total: 100 }), pedido({ id: 2, total: 50, fechaCompraYmd: '2026-10-05' }), pedido({ id: 3, total: 999, estado: 'cancelado' }), pedido({ id: 4, total: 70, fechaCompraYmd: '2026-01-02' })],
      HOY,
      3,
    )
    expect(meses.map((m) => [m.ym, m.ventasCents, m.pedidos])).toEqual([
      ['2026-10', 5000, 1],
      ['2026-11', 0, 0],
      ['2026-12', 10000, 1],
    ])
    expect(meses[0].label).toBe('oct 26')
  })

  it('el comparativo usa el mismo tramo del mes anterior (1 al día de hoy)', () => {
    const c = comparativoMes(
      [pedido({ total: 150 }), pedido({ id: 2, total: 100, fechaCompraYmd: '2026-11-20' }), pedido({ id: 3, total: 500, fechaCompraYmd: '2026-11-28' })],
      HOY,
    )
    expect(c).toEqual({ actualCents: 15000, anteriorCents: 10000, variacionPct: 50, pedidosActual: 1 })
  })

  it('en enero compara contra diciembre del año anterior; sin base no inventa %', () => {
    expect(comparativoMes([pedido({ fechaCompraYmd: '2026-12-02' })], '2027-01-05').anteriorCents).toBe(10000)
    expect(comparativoMes([pedido()], HOY).variacionPct).toBeNull()
  })
})

describe('operación', () => {
  const ps = [
    pedido({ id: 1, fechaComprometida: '2026-12-20' }),
    pedido({ id: 2, fechaComprometida: '2026-12-26' }),
    pedido({ id: 3, fechaComprometida: '2027-01-15' }),
    pedido({ id: 4, fechaComprometida: '2026-12-01', estado: 'enviado', archivado: true }),
    pedido({ id: 5, estado: 'en_produccion' }),
  ]

  it('vencidas solo cuenta pedidos activos con fecha pasada', () => {
    expect(entregasVencidas(ps, HOY).map((p) => p.id)).toEqual([1])
  })

  it('próximas entregas en la ventana de 7 días', () => {
    expect(proximasEntregas(ps, HOY, 7).map((p) => p.id)).toEqual([2])
  })

  it('embudo por etapa', () => {
    expect(embudo(ps).find((e) => e.estado === 'reservado')?.cantidad).toBe(3)
    expect(embudo(ps).find((e) => e.estado === 'en_produccion')?.cantidad).toBe(1)
  })

  it('talleres futuros y activos, en orden', () => {
    const t = [
      { id: 1, nombre: 'Pasado', fecha: '2026-09-05', inscritos: 3 },
      { id: 2, nombre: 'Enero', fecha: '2027-01-10T05:00:00.000Z', inscritos: 4 },
      { id: 3, nombre: 'Oculto', fecha: '2027-01-02', activo: false, inscritos: 0 },
    ].map((x) => TallerSchema.parse(x))
    expect(proximosTalleres(t, HOY).map((x) => x.nombre)).toEqual(['Enero'])
  })
})

describe('bandeja de alertas', () => {
  const inv = (estado: ItemInventario['estado'], fechaPreventa: string | null = null) => ({ estado, fechaPreventa }) as ItemInventario
  const pim = (faltantes: ItemPim['faltantes']) => ({ activo: true, faltantes }) as ItemPim
  // Presentado el 22-nov → vence el 15-dic (fuera de plazo al 23-dic); presentado el 4-dic → vence el 30-dic (por vencer).
  const reclamo = (estado: string, creado: string) =>
    toReclamoView(HojaSchema.parse({ id: 1, numero_hoja: 'X', consumidor_nombre: 'C', tipo_reclamacion: 'reclamo', estado, created_at: creado }), HOY)

  it('ordena por gravedad: reclamos vencidos primero', () => {
    const a = alertas({
      pedidos: [pedido({ alertaCobranza: 'Revisar' }), pedido({ id: 2, fechaComprometida: '2026-12-01' })],
      inventario: [inv('agotado'), inv('bajo'), inv('preventa', '2026-12-15')],
      pim: [pim(['costo'])],
      reclamaciones: [reclamo('pendiente', '2026-11-22T15:00:00Z'), reclamo('en_proceso', '2026-12-04T15:00:00Z'), reclamo('respondido', '2026-11-01T15:00:00Z')],
      hoyYmd: HOY,
    })
    expect(a.map((x) => x.id)).toEqual(['reclamos-vencidos', 'reclamos-por-vencer', 'cobranza', 'entregas-vencidas', 'stock', 'preventa', 'costos'])
    expect(a[0].titulo).toBe('1 reclamo fuera de plazo')
    expect(a.find((x) => x.id === 'stock')?.titulo).toBe('1 producto agotado · 1 bajo mínimo')
  })

  it('sin datos de reclamaciones no muestra alertas falsas', () => {
    expect(alertas({ pedidos: [], inventario: [], pim: [], reclamaciones: null, hoyYmd: HOY })).toEqual([])
  })
})
