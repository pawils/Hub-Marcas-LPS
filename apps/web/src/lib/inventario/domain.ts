import { dateOnly, normalizar, toCents } from '@/lib/pedidos/domain'
import type { Tone } from '@/lib/pedidos/labels'
import type { Movimiento, ProductoInventario } from './schema'

/**
 * Dominio de Inventario, puro y testeable. Dinero en céntimos.
 *
 * Estado de stock (orden de prioridad):
 * - inactivo: producto despublicado.
 * - preventa: se vende sin stock (colecciones bajo pedido); no cuenta como quiebre.
 * - agotado: stock ≤ 0.
 * - bajo: stock ≤ mínimo (mínimo por defecto 1, igual que el legacy).
 * - ok.
 */

export type EstadoStock = 'inactivo' | 'preventa' | 'agotado' | 'bajo' | 'ok'

export const ESTADO_STOCK_INFO: Record<EstadoStock, { label: string; tone: Tone }> = {
  ok: { label: 'Disponible', tone: 'success' },
  bajo: { label: 'Bajo mínimo', tone: 'warning' },
  agotado: { label: 'Agotado', tone: 'error' },
  preventa: { label: 'Preventa', tone: 'info' },
  inactivo: { label: 'Inactivo', tone: 'neutral' },
}

export const MOVIMIENTO_INFO: Record<string, { label: string; tone: Tone }> = {
  matricula_inicial: { label: 'Matrícula inicial', tone: 'neutral' },
  entrada_mercaderia: { label: 'Entrada de mercadería', tone: 'success' },
  recepcion_artesano: { label: 'Recepción de artesano', tone: 'success' },
  conteo_fisico: { label: 'Conteo físico', tone: 'info' },
  ajuste_merma: { label: 'Merma / ajuste', tone: 'error' },
  salida_venta: { label: 'Venta', tone: 'primary' },
}

export function movimientoInfo(tipo: string) {
  return MOVIMIENTO_INFO[tipo] ?? { label: tipo, tone: 'neutral' as Tone }
}

export function stockMinimo(p: ProductoInventario): number {
  return p.stock_minimo !== null && p.stock_minimo >= 0 ? p.stock_minimo : 1
}

export function esPreventa(p: ProductoInventario): boolean {
  return p.vender_sin_stock === true || p.politica_sin_stock === 'preventa'
}

export function estadoStock(p: ProductoInventario): EstadoStock {
  if (!p.activo) return 'inactivo'
  if (esPreventa(p)) return 'preventa'
  if (p.stock_actual <= 0) return 'agotado'
  if (p.stock_actual <= stockMinimo(p)) return 'bajo'
  return 'ok'
}

/** Precio de venta vigente: la oferta solo cuenta si es menor al precio. */
export function precioVigenteCents(p: ProductoInventario): number {
  const precio = toCents(p.precio)
  const oferta = toCents(p.precio_oferta)
  return oferta > 0 && oferta < precio ? oferta : precio
}

export interface ItemInventario {
  id: number
  nombre: string
  sku: string | null
  ean: string | null
  imagen: string | null
  linea: string | null
  coleccion: string | null
  ubicacion: string | null
  stock: number
  minimo: number
  estado: EstadoStock
  costoCents: number | null
  precioCents: number
  /** Margen unitario (precio vigente − costo); null si no hay costo cargado. */
  margenPct: number | null
  valorCostoCents: number | null
  valorVentaCents: number
  ultimoConteo: string | null
  fechaPreventa: string | null
}

export function toItem(p: ProductoInventario): ItemInventario {
  const stock = p.stock_actual
  const costo = toCents(p.costo_artesano)
  const costoCents = costo > 0 ? costo : null
  const precioCents = precioVigenteCents(p)
  const unidades = Math.max(0, stock)
  return {
    id: p.id,
    nombre: p.nombre,
    sku: p.sku,
    ean: p.ean,
    imagen: p.imagenes?.[0] ?? null,
    linea: p.linea,
    coleccion: p.coleccion,
    ubicacion: p.ubicacion_almacen,
    stock,
    minimo: stockMinimo(p),
    estado: estadoStock(p),
    costoCents,
    precioCents,
    margenPct: costoCents !== null && precioCents > 0 ? Math.round(((precioCents - costoCents) / precioCents) * 100) : null,
    valorCostoCents: costoCents !== null ? unidades * costoCents : null,
    valorVentaCents: unidades * precioCents,
    ultimoConteo: p.ultimo_conteo_at,
    fechaPreventa: dateOnly(p.fecha_entrega_estimada),
  }
}

export interface FiltrosInventario {
  q: string
  estado?: EstadoStock
  linea?: string
  orden: 'nombre' | 'stock' | 'valor'
  inactivos: boolean
}

export function filtrarInventario(items: readonly ItemInventario[], f: FiltrosInventario): ItemInventario[] {
  const term = normalizar(f.q)
  const out = items.filter(
    (i) =>
      (f.inactivos || i.estado !== 'inactivo') &&
      (!f.estado || i.estado === f.estado) &&
      (!f.linea || i.linea === f.linea) &&
      (!term || [i.nombre, i.sku ?? '', i.ean ?? '', i.coleccion ?? ''].some((c) => normalizar(c).includes(term))),
  )
  const byNombre = (a: ItemInventario, b: ItemInventario) => a.nombre.localeCompare(b.nombre, 'es')
  if (f.orden === 'stock') return out.sort((a, b) => a.stock - b.stock || byNombre(a, b))
  if (f.orden === 'valor') return out.sort((a, b) => b.valorVentaCents - a.valorVentaCents || byNombre(a, b))
  return out.sort(byNombre)
}

export interface ResumenInventario {
  skusActivos: number
  unidades: number
  valorCostoCents: number
  sinCosto: number
  valorVentaCents: number
  bajoMinimo: number
  agotados: number
}

export function resumirInventario(items: readonly ItemInventario[]): ResumenInventario {
  const r: ResumenInventario = { skusActivos: 0, unidades: 0, valorCostoCents: 0, sinCosto: 0, valorVentaCents: 0, bajoMinimo: 0, agotados: 0 }
  for (const i of items) {
    if (i.estado === 'inactivo') continue
    r.skusActivos++
    r.unidades += Math.max(0, i.stock)
    r.valorVentaCents += i.valorVentaCents
    if (i.valorCostoCents === null) r.sinCosto++
    else r.valorCostoCents += i.valorCostoCents
    if (i.estado === 'bajo') r.bajoMinimo++
    if (i.estado === 'agotado') r.agotados++
  }
  return r
}

export function lineasDisponibles(items: readonly ItemInventario[]): string[] {
  return [...new Set(items.map((i) => i.linea).filter((l): l is string => Boolean(l)))].sort((a, b) => a.localeCompare(b, 'es'))
}

/** Totales del kardex de un producto (entradas, salidas por venta y mermas). */
export function resumirKardex(kardex: readonly Movimiento[]) {
  let entradas = 0
  let ventas = 0
  let mermas = 0
  for (const m of kardex) {
    if (m.tipo_movimiento === 'entrada_mercaderia' || m.tipo_movimiento === 'recepcion_artesano') entradas += Math.max(0, m.delta)
    else if (m.tipo_movimiento === 'salida_venta') ventas += Math.abs(m.delta)
    else if (m.tipo_movimiento === 'ajuste_merma') mermas += Math.abs(m.delta)
  }
  return { entradas, ventas, mermas }
}
