import type {
  EstadoPago,
  LineaLegacy,
  EstadoPedido,
  PedidoLegacy,
  ProductoRef,
  TipoEntrega,
  VerificacionVoucher,
} from './schema'

/**
 * Lógica de dominio de Pedidos, pura y sin E/S (testeable).
 *
 * Decisiones:
 * - Dinero en CÉNTIMOS enteros: nunca se suman decimales en coma flotante.
 * - Nombre del producto: se muestra el nombre ACTUAL del catálogo (por SKU y,
 *   si no hay, por slug). El nombre con el que se vendió se conserva como dato
 *   histórico (`nombreOriginal`) y nunca se reescribe en la BD.
 * - Flete: recojo en taller es gratis; envío por Shalom/courier es PAGO EN
 *   DESTINO (el cliente paga al courier, Artesanitas no lo cobra; confirmado
 *   por la dueña el 23-dic-2026). Por eso el total a cobrar es solo productos
 *   y saldo = productos − pagado. Entre el 15 y 17-dic el checkout cobró S/ 10
 *   en algunos pedidos: ese monto se muestra como "envío cobrado".
 */

export const ESTADOS_ARCHIVADOS: ReadonlySet<EstadoPedido> = new Set(['enviado', 'entregado', 'post_venta', 'cancelado'])

// ── Dinero ──────────────────────────────────────────────────────────────────

/** "128.00" → 12800. Valores vacíos o inválidos → 0. */
export function toCents(value: string | number | null | undefined): number {
  if (value === null || value === undefined || value === '') return 0
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? Math.round(n * 100) : 0
}

const solesFmt = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN', minimumFractionDigits: 2 })
export function formatSoles(cents: number): string {
  return solesFmt.format(cents / 100)
}

// ── Fechas (zona Perú) ──────────────────────────────────────────────────────

export const LIMA_TZ = 'America/Lima'

/**
 * Columnas DATE de PostgreSQL: el driver `pg` las convierte a medianoche de la
 * zona del servidor legacy ("2026-12-16T05:00:00Z" en Lima, "...T00:00:00Z" en
 * UTC). Convertirlas a hora de Lima daría el día anterior en UTC, así que se
 * toma solo la parte de fecha. Válido para servidores en UTC o al oeste (Perú).
 */
export function dateOnly(value: string | null | undefined): string | null {
  if (!value) return null
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(value)
  return m ? m[1] : null
}

/** Timestamp real (TIMESTAMPTZ) → fecha calendario en Lima, "YYYY-MM-DD". */
export function limaYmd(iso: string | Date): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso
  return new Intl.DateTimeFormat('en-CA', { timeZone: LIMA_TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
}

const fechaCortaFmt = new Intl.DateTimeFormat('es-PE', { timeZone: 'UTC', day: '2-digit', month: 'short', year: 'numeric' })
/** "2026-12-16" → "16 dic 2026" (sin desfase de zona: se interpreta como fecha pura). */
export function formatYmd(ymd: string | null): string {
  if (!ymd) return '—'
  return fechaCortaFmt.format(new Date(`${ymd}T00:00:00Z`)).replace('.', '')
}

const fechaHoraFmt = new Intl.DateTimeFormat('es-PE', {
  timeZone: LIMA_TZ,
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})
export function formatFechaHora(iso: string | null): string {
  if (!iso) return '—'
  return fechaHoraFmt.format(new Date(iso)).replace('.', '')
}

// ── Catálogo: nombres actuales ──────────────────────────────────────────────

export interface CatalogIndex {
  bySku: ReadonlyMap<string, ProductoRef>
  bySlug: ReadonlyMap<string, ProductoRef>
}

export function buildCatalogIndex(productos: readonly ProductoRef[]): CatalogIndex {
  const bySku = new Map<string, ProductoRef>()
  const bySlug = new Map<string, ProductoRef>()
  for (const p of productos) {
    const sku = p.sku?.trim()
    if (sku) bySku.set(sku, p)
    bySlug.set(p.slug, p)
  }
  return { bySku, bySlug }
}

export interface LineaPedido {
  key: string
  productoId: number | null
  sku: string | null
  slug: string | null
  nombre: string
  /** Nombre con el que se vendió, solo si difiere del actual. */
  nombreOriginal: string | null
  imagen: string | null
  cantidad: number
  precioUnitCents: number
  subtotalCents: number
  esPreventa: boolean
  fechaEntrega: string | null
  /** El producto ya no existe en el catálogo (se muestra el nombre vendido). */
  huerfano: boolean
}

export function resolverLineas(pedido: PedidoLegacy, catalog: CatalogIndex): LineaPedido[] {
  const crudas: LineaLegacy[] =
    pedido.items.length > 0
      ? pedido.items
      : [
          {
            sku: '',
            ean: '',
            slug: pedido.producto_slug ?? '',
            nombre: pedido.producto_nombre ?? 'Producto',
            imagen: '',
            cantidad: Math.max(1, pedido.cantidad),
            // Pedidos antiguos sin `items`: el precio guardado es el total de productos.
            precio: toCents(pedido.producto_precio) / 100 / Math.max(1, pedido.cantidad),
          },
        ]

  return crudas.map((it, i) => {
    const sku = it.sku?.trim() || null
    const slug = it.slug?.trim() || null
    const producto = (sku && catalog.bySku.get(sku)) || (slug && catalog.bySlug.get(slug)) || null
    const vendido = it.nombre?.trim() || producto?.nombre || 'Producto'
    const actual = producto?.nombre ?? vendido
    const cantidad = Math.max(1, Math.trunc(Number(it.cantidad) || 1))
    const precioUnitCents = toCents(it.precio)
    return {
      key: `${i}-${sku ?? slug ?? 'x'}`,
      productoId: producto?.id ?? null,
      sku: sku ?? producto?.sku ?? null,
      slug: slug ?? producto?.slug ?? null,
      nombre: actual,
      nombreOriginal: actual !== vendido ? vendido : null,
      imagen: producto?.imagenes?.[0] ?? (it.imagen || null),
      cantidad,
      precioUnitCents,
      subtotalCents: precioUnitCents * cantidad,
      esPreventa: it.es_preventa === true,
      fechaEntrega: dateOnly(it.fecha_entrega_iso),
      huerfano: producto === null,
    }
  })
}

// ── Totales ─────────────────────────────────────────────────────────────────

export type Flete = 'gratis' | 'destino' | 'cobrado'

export interface Totales {
  productosCents: number
  /** Total a cobrar por Artesanitas = productos (el flete se paga en destino). */
  totalCents: number
  pagadoCents: number
  saldoCents: number
  /** Pago inicial declarado en el checkout (reserva o pago total). */
  reservaCents: number
  flete: Flete
  /** Solo si `flete === 'cobrado'`: envío que el cliente pagó a Artesanitas. */
  envioCobradoCents: number
}

export function calcularTotales(pedido: PedidoLegacy): Totales {
  const productosCents = toCents(pedido.producto_precio)
  const envioRegistradoCents = toCents(pedido.costo_envio)
  const pagadoCents = toCents(pedido.monto_pagado)
  const excedente = Math.max(0, pagadoCents - productosCents)
  // Pedidos antiguos con flete cobrado: el cliente pagó productos + envío a Artesanitas.
  const envioCobradoCents = pedido.tipo_entrega === 'provincia' ? Math.min(envioRegistradoCents, excedente) : 0
  const flete: Flete = pedido.tipo_entrega === 'recojo_local' ? 'gratis' : envioCobradoCents > 0 ? 'cobrado' : 'destino'
  const saldoCents = pedido.estado_pedido === 'cancelado' ? 0 : Math.max(0, productosCents - pagadoCents)
  return {
    productosCents,
    totalCents: productosCents,
    pagadoCents,
    saldoCents,
    reservaCents: toCents(pedido.monto_reserva),
    flete,
    envioCobradoCents,
  }
}

/**
 * Inconsistencias de cobranza que el administrador debe revisar.
 * Caso real: DAP-1226-0108 quedó con S/ 0 pagado aunque pagó S/ 60 al reservar
 * (el ERP antiguo pone el pagado en 0 al elegir "pendiente").
 */
export function alertaCobranza(pedido: PedidoLegacy, t: Totales): string | null {
  if (pedido.estado_pedido === 'cancelado') return null
  const reservaSinEnvio = Math.min(t.reservaCents, t.productosCents + t.envioCobradoCents)
  if (t.pagadoCents < reservaSinEnvio) {
    return `El pagado (${formatSoles(t.pagadoCents)}) es menor que el pago inicial del checkout (${formatSoles(reservaSinEnvio)}). Verifica los comprobantes y corrige el monto.`
  }
  if (pedido.estado_pago === 'completo' && t.saldoCents > 0) return 'Marcado como pagado 100% pero tiene saldo. Revisa los abonos.'
  if (pedido.estado_pago === 'pendiente' && t.pagadoCents > 0) return 'Figura como pago pendiente pero tiene montos pagados.'
  return null
}

// ── Vista serializable para la interfaz ─────────────────────────────────────

export interface PedidoView {
  id: number
  codigo: string
  fechaCompra: string
  fechaCompraYmd: string
  /** Columnas DATE ("YYYY-MM-DD"): compromiso, despacho y entrega. */
  fechaComprometida: string | null
  fechaDespacho: string | null
  fechaEntregado: string | null
  cliente: { nombre: string; whatsapp: string | null; dni: string | null }
  entrega: { tipo: TipoEntrega; sede: string | null; ciudad: string | null; direccion: string | null; empresa: string | null; guia: string | null }
  estado: EstadoPedido
  estadoPago: EstadoPago
  voucher: { estado: VerificacionVoucher; operacion: string | null; montoDetectadoCents: number | null; entidad: string | null; tieneComprobante: boolean }
  pagosAdicionales: number
  lineas: LineaPedido[]
  unidades: number
  totales: Totales
  alertaCobranza: string | null
  archivado: boolean
  conNombresActualizados: boolean
  notas: string | null
  origen: string | null
  /** Costo real del artesano registrado en el pedido (null si no se registró). */
  costoArtesanoCents: number | null
}

export function toPedidoView(pedido: PedidoLegacy, catalog: CatalogIndex): PedidoView {
  const lineas = resolverLineas(pedido, catalog)
  const totales = calcularTotales(pedido)
  return {
    id: pedido.id,
    codigo: pedido.codigo_pedido ?? `#${pedido.id}`,
    fechaCompra: pedido.created_at,
    fechaCompraYmd: limaYmd(pedido.created_at),
    fechaComprometida: dateOnly(pedido.fecha_entrega),
    fechaDespacho: dateOnly(pedido.fecha_despacho_courier),
    fechaEntregado: dateOnly(pedido.fecha_entrega_final),
    cliente: { nombre: pedido.nombre?.trim() || 'Sin nombre', whatsapp: pedido.whatsapp, dni: pedido.dni },
    entrega: {
      tipo: pedido.tipo_entrega,
      sede: pedido.sede_shalom,
      ciudad: pedido.ciudad_destino,
      direccion: pedido.direccion_adicional,
      empresa: pedido.empresa_envio,
      guia: pedido.guia_envio,
    },
    estado: pedido.estado_pedido,
    estadoPago: pedido.estado_pago,
    voucher: {
      estado: pedido.voucher_verificacion_ia,
      operacion: pedido.voucher_nro_operacion,
      montoDetectadoCents: pedido.voucher_monto_detectado === null ? null : toCents(pedido.voucher_monto_detectado),
      entidad: pedido.voucher_entidad_detectada,
      tieneComprobante: pedido.tiene_comprobante,
    },
    pagosAdicionales: pedido.pagos_adicionales_count,
    lineas,
    unidades: lineas.reduce((n, l) => n + l.cantidad, 0),
    totales,
    alertaCobranza: alertaCobranza(pedido, totales),
    archivado: ESTADOS_ARCHIVADOS.has(pedido.estado_pedido),
    conNombresActualizados: lineas.some((l) => l.nombreOriginal !== null),
    notas: pedido.notas,
    origen: pedido.origen,
    costoArtesanoCents: toCents(pedido.costo_artesano_total) > 0 ? toCents(pedido.costo_artesano_total) : null,
  }
}

// ── Búsqueda, filtros y paginación (en el BFF) ──────────────────────────────

/** Minúsculas y sin tildes: "Borgoña" y "borgona" coinciden. */
export function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()
}

export function coincideBusqueda(p: PedidoView, q: string): boolean {
  const term = normalizar(q)
  if (!term) return true
  const digits = term.replace(/\D/g, '')
  const campos = [
    p.codigo,
    p.cliente.nombre,
    p.cliente.dni ?? '',
    p.entrega.sede ?? '',
    p.entrega.ciudad ?? '',
    p.entrega.guia ?? '',
    ...p.lineas.flatMap((l) => [l.nombre, l.nombreOriginal ?? '', l.sku ?? '']),
  ]
  if (campos.some((c) => normalizar(c).includes(term))) return true
  // Teléfonos: se comparan solo dígitos ("987 654 321" = "987654321").
  return digits.length >= 4 && (p.cliente.whatsapp ?? '').replace(/\D/g, '').includes(digits)
}

export type Vista = 'activos' | 'archivados' | 'todos'
export type Orden = 'recientes' | 'antiguos' | 'saldo'

export interface FiltrosLocales {
  q: string
  vista: Vista
  conSaldo: boolean
  orden: Orden
}

export function filtrarYOrdenar(pedidos: readonly PedidoView[], f: FiltrosLocales): PedidoView[] {
  const out = pedidos.filter(
    (p) =>
      (f.vista === 'todos' || (f.vista === 'archivados' ? p.archivado : !p.archivado)) &&
      (!f.conSaldo || p.totales.saldoCents > 0) &&
      coincideBusqueda(p, f.q),
  )
  const byFecha = (a: PedidoView, b: PedidoView) => Date.parse(b.fechaCompra) - Date.parse(a.fechaCompra)
  if (f.orden === 'antiguos') return out.sort((a, b) => -byFecha(a, b))
  if (f.orden === 'saldo') return out.sort((a, b) => b.totales.saldoCents - a.totales.saldoCents || byFecha(a, b))
  return out.sort(byFecha)
}

export interface Pagina<T> {
  items: T[]
  page: number
  pageCount: number
  total: number
  from: number
  to: number
}

export function paginar<T>(items: readonly T[], page: number, size: number): Pagina<T> {
  const total = items.length
  const pageCount = Math.max(1, Math.ceil(total / size))
  const current = Math.min(Math.max(1, Math.trunc(page) || 1), pageCount)
  const start = (current - 1) * size
  const slice = items.slice(start, start + size)
  return { items: slice, page: current, pageCount, total, from: total ? start + 1 : 0, to: start + slice.length }
}

export interface ResumenPedidos {
  pedidos: number
  ventasCents: number
  cobradoCents: number
  porCobrarCents: number
  conSaldo: number
  alertasVoucher: number
  alertasCobranza: number
}

export function resumir(pedidos: readonly PedidoView[]): ResumenPedidos {
  const r: ResumenPedidos = { pedidos: 0, ventasCents: 0, cobradoCents: 0, porCobrarCents: 0, conSaldo: 0, alertasVoucher: 0, alertasCobranza: 0 }
  for (const p of pedidos) {
    if (p.estado === 'cancelado') continue
    r.pedidos++
    r.ventasCents += p.totales.totalCents
    r.cobradoCents += Math.min(p.totales.pagadoCents, p.totales.totalCents)
    r.porCobrarCents += p.totales.saldoCents
    if (p.totales.saldoCents > 0) r.conSaldo++
    if (p.voucher.estado === 'duplicado' || p.voucher.estado === 'monto_difiere') r.alertasVoucher++
    if (p.alertaCobranza) r.alertasCobranza++
  }
  return r
}
