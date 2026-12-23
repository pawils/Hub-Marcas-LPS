import { esPreventa, precioVigenteCents } from '@/lib/inventario/domain'
import { normalizar, toCents } from '@/lib/pedidos/domain'
import type { ProductoPim } from './schema'

/**
 * Calidad de ficha (completitud), práctica estándar de un PIM: una ficha
 * completa vende mejor (SEO, confianza) y alimenta BI (márgenes reales).
 */

export interface Chequeo {
  id: 'foto' | 'descripcion' | 'costo' | 'caracteristicas' | 'medidas' | 'clasificacion'
  label: string
}

export const CHEQUEOS: readonly Chequeo[] = [
  { id: 'foto', label: 'Foto real del producto' },
  { id: 'descripcion', label: 'Descripción de al menos 60 caracteres' },
  { id: 'costo', label: 'Costo de producción' },
  { id: 'caracteristicas', label: 'Características' },
  { id: 'medidas', label: 'Medidas / capacidad' },
  { id: 'clasificacion', label: 'Línea y colección' },
]

/** El logo de la marca usado como relleno no cuenta como foto. */
export function fotosReales(p: Pick<ProductoPim, 'imagenes'>): string[] {
  return (p.imagenes ?? []).filter((u) => u && !/logo_artesanitas/i.test(u))
}

export function faltantes(p: ProductoPim): Chequeo['id'][] {
  const out: Chequeo['id'][] = []
  if (fotosReales(p).length === 0) out.push('foto')
  if ((p.descripcion ?? '').trim().length < 60) out.push('descripcion')
  if (toCents(p.costo_artesano) <= 0) out.push('costo')
  if (!(p.caracteristicas ?? '').trim()) out.push('caracteristicas')
  if (!(p.tamano_dimensiones ?? '').trim()) out.push('medidas')
  if (!(p.linea ?? '').trim() || !(p.coleccion ?? '').trim()) out.push('clasificacion')
  return out
}

/** Porcentaje de completitud (0–100). */
export function completitud(p: ProductoPim): number {
  return Math.round(((CHEQUEOS.length - faltantes(p).length) / CHEQUEOS.length) * 100)
}

export interface ItemPim {
  id: number
  nombre: string
  slug: string
  sku: string | null
  imagen: string | null
  linea: string | null
  coleccion: string | null
  precioCents: number
  ofertaCents: number | null
  activo: boolean
  preventa: boolean
  completitud: number
  faltantes: Chequeo['id'][]
}

export function toItemPim(p: ProductoPim): ItemPim {
  const precio = toCents(p.precio)
  const vigente = precioVigenteCents(p)
  return {
    id: p.id,
    nombre: p.nombre,
    slug: p.slug,
    sku: p.sku,
    imagen: fotosReales(p)[0] ?? p.imagenes?.[0] ?? null,
    linea: p.linea,
    coleccion: p.coleccion,
    precioCents: precio,
    ofertaCents: vigente < precio ? vigente : null,
    activo: p.activo,
    preventa: esPreventa(p),
    completitud: completitud(p),
    faltantes: faltantes(p),
  }
}

export type Calidad = 'incompletos' | Chequeo['id']

export interface FiltrosPim {
  q: string
  coleccion?: string
  estado: 'activos' | 'inactivos' | 'todos'
  calidad?: Calidad
  orden: 'nombre' | 'completitud' | 'precio'
}

export function filtrarPim(items: readonly ItemPim[], f: FiltrosPim): ItemPim[] {
  const term = normalizar(f.q)
  const out = items.filter(
    (i) =>
      (f.estado === 'todos' || (f.estado === 'activos' ? i.activo : !i.activo)) &&
      (!f.coleccion || i.coleccion === f.coleccion) &&
      (!f.calidad || (f.calidad === 'incompletos' ? i.completitud < 100 : i.faltantes.includes(f.calidad))) &&
      (!term || [i.nombre, i.sku ?? '', i.slug, i.coleccion ?? ''].some((c) => normalizar(c).includes(term))),
  )
  const byNombre = (a: ItemPim, b: ItemPim) => a.nombre.localeCompare(b.nombre, 'es')
  if (f.orden === 'completitud') return out.sort((a, b) => a.completitud - b.completitud || byNombre(a, b))
  if (f.orden === 'precio') return out.sort((a, b) => b.precioCents - a.precioCents || byNombre(a, b))
  return out.sort(byNombre)
}

export function resumirPim(items: readonly ItemPim[]) {
  const activos = items.filter((i) => i.activo)
  const cuenta = (id: Chequeo['id']) => activos.filter((i) => i.faltantes.includes(id)).length
  return {
    activos: activos.length,
    inactivos: items.length - activos.length,
    completitudPromedio: activos.length ? Math.round(activos.reduce((n, i) => n + i.completitud, 0) / activos.length) : 0,
    completos: activos.filter((i) => i.completitud === 100).length,
    sinFoto: cuenta('foto'),
    sinCosto: cuenta('costo'),
    sinDescripcion: cuenta('descripcion'),
  }
}

export function coleccionesDisponibles(items: readonly ItemPim[]): string[] {
  return [...new Set(items.map((i) => i.coleccion).filter((c): c is string => Boolean(c)))].sort((a, b) => a.localeCompare(b, 'es'))
}

/** Valores iniciales del formulario de ficha (strings, tal como viajan en el FormData). */
export interface FichaValores {
  nombre: string
  descripcion: string
  precio: string
  precio_oferta: string
  etiqueta_promo: string
  costo_artesano: string
  linea: string
  sublinea: string
  coleccion: string
  tipo_producto: string
  modelo: string
  color: string
  tamano_dimensiones: string
  caracteristicas: string
  stock_minimo: string
  vender_sin_stock: boolean
  fecha_entrega_estimada: string
  activo: boolean
}

const monto = (v: string | null) => (v && Number(v) > 0 ? Number(v).toFixed(2) : '')

export function valoresFicha(p: ProductoPim): FichaValores {
  return {
    nombre: p.nombre,
    descripcion: p.descripcion ?? '',
    precio: monto(p.precio),
    precio_oferta: monto(p.precio_oferta),
    etiqueta_promo: p.etiqueta_promo ?? '',
    costo_artesano: monto(p.costo_artesano),
    linea: p.linea ?? '',
    sublinea: p.sublinea ?? '',
    coleccion: p.coleccion ?? '',
    tipo_producto: p.tipo_producto ?? '',
    modelo: p.modelo ?? '',
    color: p.color ?? '',
    tamano_dimensiones: p.tamano_dimensiones ?? '',
    caracteristicas: p.caracteristicas ?? '',
    stock_minimo: String(p.stock_minimo ?? 1),
    vender_sin_stock: esPreventa(p),
    fecha_entrega_estimada: (p.fecha_entrega_estimada ?? '').slice(0, 10),
    activo: p.activo,
  }
}

export const FICHA_VACIA: FichaValores = {
  nombre: '',
  descripcion: '',
  precio: '',
  precio_oferta: '',
  etiqueta_promo: '',
  costo_artesano: '',
  linea: 'Vajilla Artesanal',
  sublinea: '',
  coleccion: 'Catálogo General',
  tipo_producto: '',
  modelo: '',
  color: '',
  tamano_dimensiones: '',
  caracteristicas: '',
  stock_minimo: '1',
  vender_sin_stock: false,
  fecha_entrega_estimada: '',
  activo: true,
}

export function sugerenciasClasificacion(productos: readonly ProductoPim[]) {
  const uniq = (xs: (string | null)[]) => [...new Set(xs.filter((x): x is string => Boolean(x?.trim())))].sort((a, b) => a.localeCompare(b, 'es'))
  return { lineas: uniq(productos.map((p) => p.linea)), colecciones: uniq(productos.map((p) => p.coleccion)) }
}
