import { dateOnly, normalizar, toCents } from '@/lib/pedidos/domain'
import type { ProductoPublico } from './schema'

export const LOGO = '/imagenes/Artesanitas/logo_artesanitas.peru.jpg'
/** Monto de reserva por pieza en preventa (regla del checkout legacy). */
export const RESERVA_CENTS = 3000

export const CATEGORIAS = {
  tazas: 'Tazas y mugs',
  sets: 'Sets taza + platito',
  teteras: 'Teteras y vasos',
  platos: 'Platos',
  decoracion: 'Adornos y decoración',
} as const
export type Categoria = keyof typeof CATEGORIAS

/** Misma regla que el catálogo legacy (por nombre/slug/descripción), para no reordenar la tienda. */
export function categoria(slug: string, nombre: string, descripcion: string | null): Categoria {
  const s = `${slug} ${nombre} ${descripcion ?? ''}`.toLowerCase()
  const tiene = (...ws: string[]) => ws.some((w) => s.includes(w))
  if (tiene('adorno', 'elefant', 'jarron', 'jarrón', 'macet', 'munequita', 'muñequita', 'para pintar', 'corazon-de-ceramica')) return 'decoracion'
  if (tiene('tetera', 'azucarera', 'vasito', 'vaso-', 'vaso ')) return 'teteras'
  if (tiene('plato', 'platito', 'caspiana', 'set') && s.includes('taza') && !tiene('sin-plato', 'sin plato')) return 'sets'
  if (s.includes('plato') && !s.includes('taza')) return 'platos'
  return 'tazas'
}

/** Quita emojis y espacios repetidos de los nombres cargados desde redes. */
export function limpiarNombre(nombre: string): string {
  return nombre
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export interface ProductoTienda {
  id: number
  slug: string
  nombre: string
  descripcion: string | null
  sku: string | null
  precioCents: number
  /** Precio antes de la oferta (solo si hay oferta vigente). */
  precioRegularCents: number | null
  etiquetaPromo: string | null
  stock: number
  /**
   * Preventa: se vende sin stock y el servidor acepta reservarla (S/ 30 por pieza).
   * En el checkout el pago por defecto es el 100 %; la reserva es opcional.
   */
  preventa: boolean
  /** Sin stock, se vende igual pero a pago completo (el servidor no acepta reserva). */
  aPedido: boolean
  agotado: boolean
  fechaEntrega: string | null
  categoria: Categoria
  linea: string | null
  coleccion: string | null
  imagenes: string[]
  conFoto: boolean
  detalles: { medidas: string | null; color: string | null; caracteristicas: string | null }
  creadoEn: string
}

/**
 * `hoyYmd`: una fecha de entrega ya pasada no se muestra al cliente (queda "por confirmar").
 */
export function toProductoTienda(p: ProductoPublico, hoyYmd = ''): ProductoTienda {
  const precio = toCents(p.precio)
  const oferta = toCents(p.precio_oferta)
  const hayOferta = oferta > 0 && oferta < precio
  const permiteSinStock = p.vender_sin_stock || p.politica_sin_stock === 'preventa'
  // `es_preventa` lo calcula el legacy con la MISMA regla con la que acepta reservas al crear
  // el pedido. Si falta (legacy antiguo), solo se asume preventa sin stock y vendible.
  const reservable = p.es_preventa ?? (p.vender_sin_stock && p.stock_actual <= 0)
  const preventa = permiteSinStock && reservable
  const reales = (p.imagenes ?? []).filter((src) => typeof src === 'string' && src.startsWith('/') && !src.startsWith('//') && !src.includes('logo_artesanitas'))
  const nombre = limpiarNombre(p.nombre)
  return {
    id: p.id,
    slug: p.slug,
    nombre,
    descripcion: p.descripcion?.trim() || null,
    sku: p.sku,
    precioCents: hayOferta ? oferta : precio,
    precioRegularCents: hayOferta ? precio : null,
    etiquetaPromo: hayOferta ? p.etiqueta_promo?.trim() || null : null,
    stock: Math.max(0, p.stock_actual),
    preventa,
    aPedido: !preventa && permiteSinStock && p.stock_actual <= 0,
    agotado: p.stock_actual <= 0 && !permiteSinStock,
    fechaEntrega: ((f) => (f && f >= hoyYmd ? f : null))(dateOnly(p.fecha_entrega_estimada)),
    categoria: categoria(p.slug, nombre, p.descripcion),
    linea: p.linea?.trim() || null,
    coleccion: p.coleccion?.trim() || null,
    imagenes: reales.length ? reales : [LOGO],
    conFoto: reales.length > 0,
    detalles: { medidas: p.tamano_dimensiones?.trim() || null, color: p.color?.trim() || null, caracteristicas: p.caracteristicas?.trim() || null },
    creadoEn: p.created_at,
  }
}

/** Adelanto por pieza si el cliente elige reservar una pieza en preventa. */
export function reservaCents(p: Pick<ProductoTienda, 'preventa' | 'precioCents'>): number {
  return p.preventa ? Math.min(RESERVA_CENTS, p.precioCents) : p.precioCents
}

/** Cuántas piezas se pueden pedir: sin tope de stock si se vende sin stock. */
export function maxCantidad(p: Pick<ProductoTienda, 'preventa' | 'aPedido' | 'stock'>): number {
  return p.preventa || p.aPedido ? 50 : Math.min(50, p.stock)
}

export type Disponibilidad = 'stock' | 'preventa' | 'agotado'
export const disponibilidad = (p: Pick<ProductoTienda, 'preventa' | 'agotado'>): Disponibilidad => (p.preventa ? 'preventa' : p.agotado ? 'agotado' : 'stock')

// ── Filtros del catálogo ─────────────────────────────────────────────────────

export const RANGOS_PRECIO = {
  'hasta-50': { label: 'Hasta S/ 50', min: 0, max: 5000 },
  '50-70': { label: 'S/ 50 a S/ 70', min: 5000, max: 7000 },
  'mas-70': { label: 'Más de S/ 70', min: 7000, max: Infinity },
} as const
export type RangoPrecio = keyof typeof RANGOS_PRECIO

export const ORDENES = {
  recomendados: 'Recomendados',
  nuevos: 'Novedades',
  'precio-asc': 'Precio: menor a mayor',
  'precio-desc': 'Precio: mayor a menor',
} as const
export type Orden = keyof typeof ORDENES

export interface FiltrosCatalogo {
  q?: string
  categoria?: Categoria
  coleccion?: string
  entrega?: 'stock' | 'preventa'
  precio?: RangoPrecio
  orden?: Orden
}

function coincide(p: ProductoTienda, f: FiltrosCatalogo, ignorar?: keyof FiltrosCatalogo): boolean {
  const term = ignorar === 'q' ? '' : normalizar(f.q ?? '')
  if (term && !term.split(/\s+/).every((t) => normalizar([p.nombre, p.coleccion ?? '', p.linea ?? '', p.descripcion ?? '', p.sku ?? ''].join(' ')).includes(t))) return false
  if (ignorar !== 'categoria' && f.categoria && p.categoria !== f.categoria) return false
  if (ignorar !== 'coleccion' && f.coleccion && p.coleccion !== f.coleccion) return false
  if (ignorar !== 'entrega' && f.entrega && disponibilidad(p) !== f.entrega) return false
  if (ignorar !== 'precio' && f.precio) {
    const r = RANGOS_PRECIO[f.precio]
    if (p.precioCents < r.min || p.precioCents >= r.max) return false
  }
  return true
}

/**
 * Recomendados: disponibles primero, luego con foto real, luego lo más nuevo.
 * Agotados siempre al final (siguen visibles para no romper enlaces compartidos).
 */
export function filtrarCatalogo(productos: readonly ProductoTienda[], f: FiltrosCatalogo): ProductoTienda[] {
  const lista = productos.filter((p) => coincide(p, f))
  const porDefecto = (a: ProductoTienda, b: ProductoTienda) =>
    Number(a.agotado) - Number(b.agotado) || Number(b.conFoto) - Number(a.conFoto) || b.creadoEn.localeCompare(a.creadoEn)
  const orden: Record<Orden, (a: ProductoTienda, b: ProductoTienda) => number> = {
    recomendados: porDefecto,
    nuevos: (a, b) => Number(a.agotado) - Number(b.agotado) || b.creadoEn.localeCompare(a.creadoEn),
    'precio-asc': (a, b) => Number(a.agotado) - Number(b.agotado) || a.precioCents - b.precioCents,
    'precio-desc': (a, b) => Number(a.agotado) - Number(b.agotado) || b.precioCents - a.precioCents,
  }
  return lista.sort(orden[f.orden ?? 'recomendados'])
}

/** Conteos por faceta respetando los demás filtros (para mostrar "(12)" junto a cada opción). */
export function facetas(productos: readonly ProductoTienda[], f: FiltrosCatalogo) {
  const contar = <K extends string>(campo: keyof FiltrosCatalogo, clave: (p: ProductoTienda) => K | null) => {
    const m = new Map<K, number>()
    for (const p of productos) {
      if (!coincide(p, f, campo)) continue
      const k = clave(p)
      if (k) m.set(k, (m.get(k) ?? 0) + 1)
    }
    return m
  }
  return {
    categorias: contar('categoria', (p) => p.categoria),
    colecciones: contar('coleccion', (p) => p.coleccion),
    entrega: contar('entrega', (p) => {
      const d = disponibilidad(p)
      return d === 'agotado' ? null : d
    }),
    precios: contar('precio', (p) => (Object.keys(RANGOS_PRECIO) as RangoPrecio[]).find((k) => p.precioCents >= RANGOS_PRECIO[k].min && p.precioCents < RANGOS_PRECIO[k].max) ?? null),
  }
}

/** Relacionados: misma colección, luego misma categoría; nunca agotados. */
export function relacionados(productos: readonly ProductoTienda[], p: ProductoTienda, n = 4): ProductoTienda[] {
  const otros = productos.filter((x) => x.id !== p.id && !x.agotado)
  const puntaje = (x: ProductoTienda) => (p.coleccion && x.coleccion === p.coleccion ? 2 : 0) + (x.categoria === p.categoria ? 1 : 0) + (x.conFoto ? 0.5 : 0)
  return otros.sort((a, b) => puntaje(b) - puntaje(a) || b.creadoEn.localeCompare(a.creadoEn)).slice(0, n)
}
