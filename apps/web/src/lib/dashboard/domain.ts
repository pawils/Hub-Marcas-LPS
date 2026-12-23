import type { ItemInventario } from '@/lib/inventario/domain'
import { dateOnly, ESTADOS_ARCHIVADOS, type PedidoView } from '@/lib/pedidos/domain'
import type { EstadoPedido } from '@/lib/pedidos/schema'
import type { ItemPim } from '@/lib/pim/domain'
import type { Tone } from '@/lib/pedidos/labels'
import type { Reclamacion, Taller } from './schema'

/** Suma días a una fecha calendario "YYYY-MM-DD" (sin zona horaria). */
export function sumarDias(ymd: string, dias: number): string {
  const d = new Date(`${ymd}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + dias)
  return d.toISOString().slice(0, 10)
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

export interface VentasMes {
  ym: string
  label: string
  ventasCents: number
  pedidos: number
}

const vigente = (p: PedidoView) => p.estado !== 'cancelado'

/** Ventas (productos, sin cancelados) por mes de compra en Lima; últimos `n` meses, del más antiguo al actual. */
export function ventasPorMes(pedidos: readonly PedidoView[], hoyYmd: string, n = 6): VentasMes[] {
  const [y, m] = hoyYmd.split('-').map(Number)
  const meses: VentasMes[] = []
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(y, m - 1 - i, 1))
    const ym = d.toISOString().slice(0, 7)
    meses.push({ ym, label: `${MESES[d.getUTCMonth()]} ${String(d.getUTCFullYear()).slice(2)}`, ventasCents: 0, pedidos: 0 })
  }
  const idx = new Map(meses.map((mes) => [mes.ym, mes]))
  for (const p of pedidos) {
    const mes = vigente(p) ? idx.get(p.fechaCompraYmd.slice(0, 7)) : undefined
    if (!mes) continue
    mes.ventasCents += p.totales.totalCents
    mes.pedidos++
  }
  return meses
}

export interface Comparativo {
  actualCents: number
  anteriorCents: number
  /** Variación % redondeada; null si el período anterior no tuvo ventas. */
  variacionPct: number | null
  pedidosActual: number
}

/**
 * Mes en curso vs. el mismo tramo del mes anterior (1 al día de hoy):
 * comparar un mes a medias contra un mes completo engaña.
 */
export function comparativoMes(pedidos: readonly PedidoView[], hoyYmd: string): Comparativo {
  const ymActual = hoyYmd.slice(0, 7)
  const dia = Number(hoyYmd.slice(8, 10))
  const [y, m] = hoyYmd.split('-').map(Number)
  const ymAnterior = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7)
  let actualCents = 0
  let anteriorCents = 0
  let pedidosActual = 0
  for (const p of pedidos) {
    if (!vigente(p)) continue
    const ym = p.fechaCompraYmd.slice(0, 7)
    if (ym === ymActual) {
      actualCents += p.totales.totalCents
      pedidosActual++
    } else if (ym === ymAnterior && Number(p.fechaCompraYmd.slice(8, 10)) <= dia) {
      anteriorCents += p.totales.totalCents
    }
  }
  return {
    actualCents,
    anteriorCents,
    variacionPct: anteriorCents > 0 ? Math.round(((actualCents - anteriorCents) / anteriorCents) * 100) : null,
    pedidosActual,
  }
}

/** Etapas operativas (pedidos activos) en orden de flujo. */
export const ETAPAS: readonly EstadoPedido[] = ['cotizado', 'reservado', 'encargado_artesano', 'en_produccion', 'recibido_taller']

export function embudo(pedidos: readonly PedidoView[]): { estado: EstadoPedido; cantidad: number }[] {
  return ETAPAS.map((estado) => ({ estado, cantidad: pedidos.filter((p) => p.estado === estado).length }))
}

const activo = (p: PedidoView) => !ESTADOS_ARCHIVADOS.has(p.estado)

/** Pedidos activos con fecha comprometida ya pasada (no despachados a tiempo). */
export function entregasVencidas(pedidos: readonly PedidoView[], hoyYmd: string): PedidoView[] {
  return pedidos
    .filter((p) => activo(p) && p.fechaComprometida !== null && p.fechaComprometida < hoyYmd)
    .sort((a, b) => a.fechaComprometida!.localeCompare(b.fechaComprometida!))
}

/** Pedidos activos con entrega comprometida entre hoy y los próximos `dias`. */
export function proximasEntregas(pedidos: readonly PedidoView[], hoyYmd: string, dias = 7): PedidoView[] {
  const hasta = sumarDias(hoyYmd, dias)
  return pedidos
    .filter((p) => activo(p) && p.fechaComprometida !== null && p.fechaComprometida >= hoyYmd && p.fechaComprometida <= hasta)
    .sort((a, b) => a.fechaComprometida!.localeCompare(b.fechaComprometida!))
}

export function proximosTalleres(talleres: readonly Taller[], hoyYmd: string): Taller[] {
  return talleres
    .filter((t) => t.activo !== false && (dateOnly(t.fecha) ?? '') >= hoyYmd)
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
}

export interface Alerta {
  id: string
  tone: Tone
  titulo: string
  detalle: string
  href: string
}

export interface FuentesAlertas {
  pedidos: readonly PedidoView[]
  inventario: readonly ItemInventario[]
  pim: readonly ItemPim[]
  /** null = la fuente no respondió (no se inventan ceros). */
  reclamaciones: readonly Reclamacion[] | null
  hoyYmd: string
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`

/**
 * Bandeja "Requiere atención", ordenada por gravedad: primero lo legal
 * (plazos del Libro de Reclamaciones), luego dinero, clientes y stock.
 */
export function alertas(f: FuentesAlertas): Alerta[] {
  const out: Alerta[] = []

  if (f.reclamaciones) {
    const abiertas = f.reclamaciones.filter((r) => r.estado !== 'respondido')
    const vencidas = abiertas.filter((r) => (r.dias_habiles_restantes ?? 0) < 0)
    const porVencer = abiertas.filter((r) => (r.dias_habiles_restantes ?? 99) >= 0 && (r.dias_habiles_restantes ?? 99) <= 5)
    if (vencidas.length)
      out.push({ id: 'reclamos-vencidos', tone: 'error', titulo: plural(vencidas.length, 'reclamo fuera de plazo', 'reclamos fuera de plazo'), detalle: 'El plazo legal de respuesta (15 días hábiles) ya venció. Riesgo de multa de INDECOPI.', href: '/admin/reclamaciones' })
    if (porVencer.length)
      out.push({ id: 'reclamos-por-vencer', tone: 'warning', titulo: plural(porVencer.length, 'reclamo por vencer', 'reclamos por vencer'), detalle: 'Quedan 5 días hábiles o menos para responder.', href: '/admin/reclamaciones' })
  }

  const cobranza = f.pedidos.filter((p) => p.alertaCobranza)
  if (cobranza.length)
    out.push({ id: 'cobranza', tone: 'error', titulo: plural(cobranza.length, 'pedido con cobro por revisar', 'pedidos con cobro por revisar'), detalle: 'El pagado no cuadra con la reserva o el estado de pago.', href: '/admin/pedidos?vista=todos&saldo=1&orden=saldo' })

  const vouchers = f.pedidos.filter((p) => p.estado !== 'cancelado' && (p.voucher.estado === 'duplicado' || p.voucher.estado === 'monto_difiere'))
  if (vouchers.length)
    out.push({ id: 'vouchers', tone: 'error', titulo: plural(vouchers.length, 'comprobante sospechoso', 'comprobantes sospechosos'), detalle: 'Operación duplicada o monto distinto al esperado.', href: '/admin/pedidos?vista=todos&voucher=alertas' })

  const vencidas = entregasVencidas(f.pedidos, f.hoyYmd)
  if (vencidas.length)
    out.push({ id: 'entregas-vencidas', tone: 'warning', titulo: plural(vencidas.length, 'entrega comprometida vencida', 'entregas comprometidas vencidas'), detalle: 'Pedidos activos cuya fecha prometida ya pasó: avisar al cliente o despachar.', href: '/admin/pedidos?orden=antiguos' })

  const agotados = f.inventario.filter((i) => i.estado === 'agotado')
  const bajos = f.inventario.filter((i) => i.estado === 'bajo')
  if (agotados.length || bajos.length)
    out.push({ id: 'stock', tone: agotados.length ? 'warning' : 'info', titulo: `${plural(agotados.length, 'producto agotado', 'productos agotados')} · ${bajos.length} bajo mínimo`, detalle: 'Reponer o activar preventa para no perder ventas.', href: '/admin/inventario?orden=stock' })

  const preventaVencida = f.inventario.filter((i) => i.estado === 'preventa' && i.fechaPreventa !== null && i.fechaPreventa < f.hoyYmd)
  if (preventaVencida.length)
    out.push({ id: 'preventa', tone: 'warning', titulo: plural(preventaVencida.length, 'preventa con fecha vencida', 'preventas con fecha vencida'), detalle: 'La tienda sigue prometiendo una fecha que ya pasó.', href: '/admin/inventario?estado=preventa' })

  const sinCosto = f.pim.filter((i) => i.activo && i.faltantes.includes('costo'))
  if (sinCosto.length)
    out.push({ id: 'costos', tone: 'info', titulo: plural(sinCosto.length, 'producto sin costo', 'productos sin costo'), detalle: 'Sin costo no hay margen real en BI ni valorización de inventario.', href: '/admin/pim?calidad=costo' })

  return out
}
