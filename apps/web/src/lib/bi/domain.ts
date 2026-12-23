import { sumarDias, type VentasMes } from '@/lib/dashboard/domain'
import { toCents, type PedidoView } from '@/lib/pedidos/domain'
import type { ProductoInventario } from '@/lib/inventario/schema'

/**
 * BI & Rentabilidad calculado en el BFF.
 *
 * Por qué no se usa `GET /bi-resumen` del legacy: trata como costo real el
 * `costo_artesano_total = 0.00` que el legacy guarda por defecto en cada pedido,
 * y un producto sin costo como costo 0. Resultado: márgenes cercanos al 100 %.
 * Aquí un costo desconocido es desconocido: el margen se calcula solo sobre las
 * ventas con costo registrado y siempre se muestra esa cobertura.
 */

export const PERIODOS = ['mes', 'mes-anterior', '90d', 'anio', 'todo'] as const
export type Periodo = (typeof PERIODOS)[number]

export const PERIODO_LABEL: Record<Periodo, string> = {
  mes: 'Este mes',
  'mes-anterior': 'Mes anterior',
  '90d': 'Últimos 90 días',
  anio: 'Este año',
  todo: 'Todo',
}

export interface Rango {
  desde: string | null
  hasta: string | null
}

const inicioMes = (ymd: string, mesesAtras = 0) => {
  const [y, m] = ymd.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1 - mesesAtras, 1)).toISOString().slice(0, 10)
}
const finMes = (ymd: string) => sumarDias(inicioMes(ymd, -1), -1)
const diasEntre = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000)

/** Rango del período y el período anterior equivalente (mismo tramo) para comparar. */
export function rangos(periodo: Periodo, hoy: string): { actual: Rango; anterior: Rango | null } {
  switch (periodo) {
    case 'mes': {
      const desde = inicioMes(hoy)
      const prevDesde = inicioMes(hoy, 1)
      // Mismo tramo del mes anterior (1–23 vs 1–23), acotado al fin de ese mes.
      const prevHasta = [sumarDias(prevDesde, diasEntre(desde, hoy)), finMes(prevDesde)].sort()[0]
      return { actual: { desde, hasta: hoy }, anterior: { desde: prevDesde, hasta: prevHasta } }
    }
    case 'mes-anterior': {
      const desde = inicioMes(hoy, 1)
      const prev = inicioMes(hoy, 2)
      return { actual: { desde, hasta: finMes(desde) }, anterior: { desde: prev, hasta: finMes(prev) } }
    }
    case '90d': {
      const desde = sumarDias(hoy, -89)
      return { actual: { desde, hasta: hoy }, anterior: { desde: sumarDias(desde, -90), hasta: sumarDias(desde, -1) } }
    }
    case 'anio': {
      const desde = `${hoy.slice(0, 4)}-01-01`
      const y = Number(hoy.slice(0, 4)) - 1
      return { actual: { desde, hasta: hoy }, anterior: { desde: `${y}-01-01`, hasta: `${y}${hoy.slice(4)}` } }
    }
    case 'todo':
      return { actual: { desde: null, hasta: null }, anterior: null }
  }
}

const enRango = (ymd: string, r: Rango) => (!r.desde || ymd >= r.desde) && (!r.hasta || ymd <= r.hasta)

export interface ProductoCosto {
  id: number
  nombre: string
  linea: string
  coleccion: string
  /** null = sin costo registrado. */
  costoUnitCents: number | null
  precioCents: number
}

export function indexarProductos(productos: readonly ProductoInventario[]): Map<number, ProductoCosto> {
  return new Map(
    productos.map((p) => {
      const costo = toCents(p.costo_artesano)
      return [
        p.id,
        {
          id: p.id,
          nombre: p.nombre,
          linea: p.linea?.trim() || 'Sin línea',
          coleccion: p.coleccion?.trim() || 'Sin colección',
          costoUnitCents: costo > 0 ? costo : null,
          precioCents: toCents(p.precio),
        },
      ]
    }),
  )
}

/** Una línea vendida con su parte de la venta del pedido y su costo (si se conoce). */
export interface Venta {
  pedidoId: number
  ym: string
  productoId: number | null
  nombre: string
  linea: string
  coleccion: string
  unidades: number
  ventaCents: number
  costoCents: number | null
}

/** Reparte `total` en proporción a `pesos`, sin perder céntimos (el resto va al último). */
export function repartir(total: number, pesos: readonly number[]): number[] {
  const suma = pesos.reduce((a, b) => a + b, 0)
  if (suma <= 0) return pesos.map((_, i) => (i === pesos.length - 1 ? total : 0))
  let acumulado = 0
  return pesos.map((p, i) => {
    if (i === pesos.length - 1) return total - acumulado
    const parte = Math.round((total * p) / suma)
    acumulado += parte
    return parte
  })
}

/**
 * Líneas vendidas de pedidos vigentes en el rango. La venta del pedido (productos,
 * sin flete) se reparte entre sus líneas para que la suma cuadre con el total.
 * Costo: el registrado en el pedido (si lo hay) repartido igual; si no, el costo
 * actual del producto × unidades; si tampoco, desconocido.
 */
export function expandirVentas(pedidos: readonly PedidoView[], productos: ReadonlyMap<number, ProductoCosto>, r: Rango): Venta[] {
  const out: Venta[] = []
  for (const p of pedidos) {
    if (p.estado === 'cancelado' || !enRango(p.fechaCompraYmd, r) || p.lineas.length === 0) continue
    const ventas = repartir(p.totales.productosCents, p.lineas.map((l) => l.subtotalCents || l.cantidad))
    const costosPedido = p.costoArtesanoCents === null ? null : repartir(p.costoArtesanoCents, ventas)
    p.lineas.forEach((l, i) => {
      const prod = l.productoId === null ? undefined : productos.get(l.productoId)
      const costoProducto = prod?.costoUnitCents == null ? null : prod.costoUnitCents * l.cantidad
      out.push({
        pedidoId: p.id,
        ym: p.fechaCompraYmd.slice(0, 7),
        productoId: l.productoId,
        nombre: prod?.nombre ?? l.nombre,
        linea: prod?.linea ?? 'Sin línea',
        coleccion: prod?.coleccion ?? 'Sin colección',
        unidades: l.cantidad,
        ventaCents: ventas[i],
        costoCents: costosPedido ? costosPedido[i] : costoProducto,
      })
    })
  }
  return out
}

export interface Rentabilidad {
  ventasCents: number
  unidades: number
  /** Ventas de líneas con costo conocido (base del margen). */
  ventasConCostoCents: number
  costoCents: number
  /** Margen bruto sobre ventas con costo; null si no hay ninguna. */
  margenCents: number | null
  margenPct: number | null
  /** % de las ventas cuyo costo se conoce. */
  coberturaPct: number | null
}

export function rentabilidad(ventas: readonly Venta[]): Rentabilidad {
  let ventasCents = 0
  let unidades = 0
  let ventasConCostoCents = 0
  let costoCents = 0
  for (const v of ventas) {
    ventasCents += v.ventaCents
    unidades += v.unidades
    if (v.costoCents !== null) {
      ventasConCostoCents += v.ventaCents
      costoCents += v.costoCents
    }
  }
  const margenCents = ventasConCostoCents > 0 ? ventasConCostoCents - costoCents : null
  return {
    ventasCents,
    unidades,
    ventasConCostoCents,
    costoCents,
    margenCents,
    margenPct: margenCents === null ? null : Math.round((margenCents / ventasConCostoCents) * 1000) / 10,
    coberturaPct: ventasCents > 0 ? Math.round((ventasConCostoCents / ventasCents) * 100) : null,
  }
}

export interface Grupo extends Rentabilidad {
  nombre: string
  pedidos: number
  participacionPct: number
}

export function agrupar(ventas: readonly Venta[], clave: 'linea' | 'coleccion'): Grupo[] {
  const grupos = new Map<string, Venta[]>()
  for (const v of ventas) grupos.set(v[clave], [...(grupos.get(v[clave]) ?? []), v])
  const total = ventas.reduce((n, v) => n + v.ventaCents, 0)
  return [...grupos]
    .map(([nombre, vs]) => {
      const r = rentabilidad(vs)
      return { nombre, ...r, pedidos: new Set(vs.map((v) => v.pedidoId)).size, participacionPct: total ? Math.round((r.ventasCents / total) * 1000) / 10 : 0 }
    })
    .sort((a, b) => b.ventasCents - a.ventasCents)
}

export interface ProductoVendido extends Rentabilidad {
  productoId: number | null
  nombre: string
  pedidos: number
  /** Sin costo registrado en ninguna de sus ventas: hay que completarlo en el PIM. */
  sinCosto: boolean
}

export function porProducto(ventas: readonly Venta[]): ProductoVendido[] {
  const grupos = new Map<string, Venta[]>()
  for (const v of ventas) {
    const k = v.productoId === null ? `x:${v.nombre}` : `p:${v.productoId}`
    grupos.set(k, [...(grupos.get(k) ?? []), v])
  }
  return [...grupos.values()]
    .map((vs) => {
      const r = rentabilidad(vs)
      return { productoId: vs[0].productoId, nombre: vs[0].nombre, pedidos: new Set(vs.map((v) => v.pedidoId)).size, sinCosto: r.ventasConCostoCents === 0, ...r }
    })
    .sort((a, b) => b.ventasCents - a.ventasCents || b.unidades - a.unidades)
}

export interface Resumen extends Rentabilidad {
  pedidos: number
  ticketCents: number
  cobradoCents: number
  porCobrarCents: number
  /** Variación de ventas vs el período anterior; null si no aplica o no hubo ventas. */
  variacionPct: number | null
  ventasAnteriorCents: number | null
}

export function resumir(pedidos: readonly PedidoView[], ventas: readonly Venta[], ventasAnteriores: readonly Venta[] | null, r: Rango): Resumen {
  const vigentes = pedidos.filter((p) => p.estado !== 'cancelado' && enRango(p.fechaCompraYmd, r))
  const rent = rentabilidad(ventas)
  const anterior = ventasAnteriores ? ventasAnteriores.reduce((n, v) => n + v.ventaCents, 0) : null
  return {
    ...rent,
    pedidos: vigentes.length,
    ticketCents: vigentes.length ? Math.round(rent.ventasCents / vigentes.length) : 0,
    cobradoCents: vigentes.reduce((n, p) => n + Math.min(p.totales.pagadoCents, p.totales.productosCents), 0),
    porCobrarCents: vigentes.reduce((n, p) => n + p.totales.saldoCents, 0),
    ventasAnteriorCents: anterior,
    variacionPct: anterior ? Math.round(((rent.ventasCents - anterior) / anterior) * 100) : null,
  }
}

/** Rango del gráfico: un período de un solo mes se muestra con los 5 meses previos de contexto. */
export function rangoSerie(r: Rango): Rango {
  if (r.desde && r.hasta && r.desde.slice(0, 7) === r.hasta.slice(0, 7)) return { desde: inicioMes(r.desde, 5), hasta: r.hasta }
  return r
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

/** Serie mensual continua del período (meses sin ventas en 0). */
export function serieMensual(ventas: readonly Venta[], r: Rango, hoy: string): VentasMes[] {
  const meses = [...new Set(ventas.map((v) => v.ym))].sort()
  const desde = (r.desde ?? meses[0] ?? hoy).slice(0, 7)
  const hasta = (r.hasta ?? hoy).slice(0, 7)
  const out: VentasMes[] = []
  for (let ym = desde; ym <= hasta; ) {
    const [y, m] = ym.split('-').map(Number)
    const delMes = ventas.filter((v) => v.ym === ym)
    out.push({ ym, label: `${MESES[m - 1]} ${String(y).slice(2)}`, ventasCents: delMes.reduce((n, v) => n + v.ventaCents, 0), pedidos: new Set(delMes.map((v) => v.pedidoId)).size })
    ym = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7)
  }
  return out
}
