import { z } from 'zod'
import { TallerSchema } from '@/lib/talleres/schema'
import type { ProductoParaCarrito } from './carrito'
import { VOUCHER_MAX_BYTES, VOUCHER_TIPOS } from './checkout'
import { maxCantidad, type ProductoTienda } from './domain'

/** Producto de la tienda → ítem del carrito (mismo formato que el legacy). */
export function paraCarrito(p: ProductoTienda): ProductoParaCarrito {
  return { slug: p.slug, sku: p.sku, nombre: p.nombre, precioCents: p.precioCents, preventa: p.preventa, imagen: p.imagenes[0], max: maxCantidad(p) }
}

// ── /pedido?producto= ───────────────────────────────────────────────────────

/** Alias de `?producto=` usados en anuncios y enlaces antiguos (de `pedido.js`). */
export const ALIAS_PEDIDO: Record<string, string> = {
  'papa-noel': 'taza-navidad-papa-noel',
  'muneco-de-nieve': 'taza-muneco-de-nieve',
  'arbolito-chocolatosa': 'taza-arbolito-chocolatosa',
  'arbolito-rosa': 'taza-arbolito-rosa',
  'taza-navidad': 'taza-navidad-papa-noel',
  'navidad-papa-noel': 'taza-navidad-papa-noel',
  navidad: 'taza-navidad-papa-noel',
  'taza-rapunzel': 'taza-rapunzel-morada-sin-plato',
  'taza-rapunzel-sin-plato': 'taza-rapunzel-morada-sin-plato',
  'taza-rapunzel-lineas': 'taza-rapunzel-morada-lineas',
  'taza-rapunzel-con-plato': 'taza-rapunzel-palo-rosa-plato',
  'taza-rapunzel-palo-rosa': 'taza-rapunzel-palo-rosa-plato',
  rapunzel: 'taza-rapunzel-morada-sin-plato',
  'rapunzel-morada': 'taza-rapunzel-morada-sin-plato',
  'rapunzel-rosa-flamenco': 'taza-rapunzel-rosa-flamenco-sin-plato',
  'rapunzel-palo-rosa': 'taza-rapunzel-palo-rosa-sin-plato',
  'rapunzel-lineas': 'taza-rapunzel-morada-lineas',
  'rapunzel-plato': 'taza-rapunzel-palo-rosa-plato',
  'taza-stich-sin-plato': 'taza-stich',
  stich: 'taza-stich',
  'taza-copa-pistone': 'taza-piston-cup',
  'copa-pistone': 'taza-piston-cup',
  'piston-cup': 'taza-piston-cup',
  pistone: 'taza-piston-cup',
  'van-gogh': 'taza-van-gogh',
  azucarera: 'azucarera-van-gogh',
  vasito: 'vasito-van-gogh',
}

const sinTildes = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')

/** Producto vendible al que apunta `?producto=` (slug o alias), o null. */
export function resolverProductoPedido(param: string | null | undefined, productos: readonly ProductoTienda[]): ProductoTienda | null {
  const limpio = sinTildes(String(param ?? '').trim().toLowerCase())
  if (!limpio) return null
  const slug = productos.some((p) => p.slug === limpio) ? limpio : (ALIAS_PEDIDO[limpio] ?? ALIAS_PEDIDO[limpio.replace(/^taza-/, '')] ?? limpio)
  const p = productos.find((x) => x.slug === slug)
  return p && !p.agotado ? p : null
}

// ── Colección Rapunzel ──────────────────────────────────────────────────────

/** Mismo criterio que la landing legacy (`rapunzel.js`). */
export function esRapunzel(p: Pick<ProductoTienda, 'slug' | 'nombre' | 'coleccion'>): boolean {
  return (
    /rapunzel/i.test(p.coleccion ?? '') || /rapunzel|palo-rosa|morada-full|morada-con-lineas|taza-rosada/i.test(p.slug) || /rapunzel/i.test(p.nombre)
  )
}

export const VISTAS_RAPUNZEL = { todos: 'Todos', stock: 'Entrega inmediata', plato: 'Con platito', preventa: 'Preventa y a pedido' } as const
export type VistaRapunzel = keyof typeof VISTAS_RAPUNZEL

export function parseVistaRapunzel(v: unknown): VistaRapunzel {
  const s = Array.isArray(v) ? v[0] : v
  return typeof s === 'string' && s in VISTAS_RAPUNZEL ? (s as VistaRapunzel) : 'todos'
}

export function filtrarRapunzel(lista: readonly ProductoTienda[], vista: VistaRapunzel): ProductoTienda[] {
  const conPlato = (p: ProductoTienda) => /plato/i.test(`${p.slug} ${p.nombre}`) && !/sin[- ]plato/i.test(`${p.slug} ${p.nombre}`)
  const enStock = (p: ProductoTienda) => !p.preventa && !p.aPedido && !p.agotado
  const f = { todos: () => true, stock: enStock, plato: conPlato, preventa: (p: ProductoTienda) => p.preventa || p.aPedido }[vista]
  // Disponibles primero, agotados al final.
  return lista.filter(f).sort((a, b) => Number(a.agotado) - Number(b.agotado))
}

// ── Cumpleaños y talleres privados (precios de la landing legacy) ───────────

export const PAQUETES_CUMPLEANOS = [
  { id: 'arcilla', nombre: 'Taller de Arcilla', precioCents: 6500, incluye: ['Arcilla', 'Guía personalizada durante todo el taller', 'Herramientas de trabajo', '3 piezas pequeñas o 1 pieza grande por participante'] },
  {
    id: 'munequito',
    nombre: 'Arcilla + Muñequito',
    precioCents: 8500,
    destacado: 'Más popular',
    incluye: ['Arcilla', 'Elaboración de una pieza en arcilla', 'Pintado de un muñequito', 'Pinturas y pinceles', 'Guía personalizada durante toda la experiencia'],
  },
  {
    id: 'taza',
    nombre: 'Arcilla + Taza con platito',
    precioCents: 9500,
    incluye: ['Arcilla', 'Elaboración de una pieza en arcilla', 'Pintado de una taza con su platito', 'Pinturas y pinceles', 'Horneado de la taza y la pieza de arcilla', 'Guía personalizada durante toda la experiencia'],
  },
] as const

export const MINIMO_PARTICIPANTES = 5

// ── Talleres abiertos e inscripción ─────────────────────────────────────────

export const TalleresPublicosSchema = z.object({ success: z.literal(true), talleres: z.array(TallerSchema.omit({ activo: true, inscritos: true })) })

export interface TallerPublico {
  id: number
  nombre: string
  fecha: string
  hora: string | null
  ubicacion: string | null
  precioCents: number | null
  paraNinos: boolean
}

export function aTallerPublico(t: z.infer<typeof TalleresPublicosSchema>['talleres'][number]): TallerPublico {
  return {
    id: t.id,
    nombre: t.nombre.trim(),
    fecha: t.fecha.slice(0, 10),
    hora: t.hora ? t.hora.slice(0, 5) : null,
    ubicacion: t.ubicacion,
    precioCents: t.precio === null || Number.isNaN(t.precio) ? null : Math.round(t.precio * 100),
    paraNinos: t.es_para_ninos,
  }
}

/** Adelanto mínimo para separar un cupo (el resto se paga el día del taller). */
export const ADELANTO_TALLER_CENTS = 2000

export const InscripcionInputSchema = z
  .object({
    taller_id: z.coerce.number({ error: 'Elige el taller.' }).int().positive('Elige el taller.'),
    nombre: z.string().trim().min(3, 'Escribe tu nombre completo.').max(100),
    edad: z.coerce.number({ error: 'Ingresa una edad válida.' }).int('Ingresa una edad válida.').min(1, 'Ingresa una edad válida.').max(119, 'Ingresa una edad válida.'),
    whatsapp: z
      .string()
      .transform((v) => v.replace(/[\s()-]/g, '').replace(/^\+?51(?=9\d{8}$)/, ''))
      .pipe(z.string().regex(/^9\d{8}$/, 'Ingresa un celular de 9 dígitos que empiece con 9.')),
    acompanantes: z.array(z.string().trim().max(100)).transform((a) => a.filter(Boolean).slice(0, 10)),
  })
  .loose()
export type InscripcionInput = z.infer<typeof InscripcionInputSchema>

export type CampoInscripcion = 'taller_id' | 'nombre' | 'edad' | 'whatsapp' | 'acompanantes' | 'comprobante'

export function validarInscripcion(
  raw: unknown,
  taller: TallerPublico | undefined,
  comprobante: { type: string; size: number } | null,
): { ok: true; datos: InscripcionInput } | { ok: false; errores: Partial<Record<CampoInscripcion, string>> } {
  const r = InscripcionInputSchema.safeParse(raw)
  const errores: Partial<Record<CampoInscripcion, string>> = {}
  if (!r.success) for (const i of r.error.issues) errores[i.path[0] as CampoInscripcion] ??= i.message
  if (!taller) errores.taller_id ??= 'Elige el taller.'
  const acomp = typeof raw === 'object' && raw && 'acompanantes' in raw && Array.isArray(raw.acompanantes) ? raw.acompanantes : []
  if (taller?.paraNinos && !acomp.some((x) => String(x ?? '').trim())) errores.acompanantes = 'Escribe el nombre de al menos un acompañante (mamá, papá o tutor).'
  if (!comprobante || comprobante.size === 0) errores.comprobante = 'Adjunta la captura de tu pago por Plin o Yape.'
  else if (!(VOUCHER_TIPOS as readonly string[]).includes(comprobante.type.toLowerCase())) errores.comprobante = 'La captura debe ser una imagen JPG, PNG o WEBP.'
  else if (comprobante.size > VOUCHER_MAX_BYTES) errores.comprobante = 'La imagen pesa más de 5 MB. Envía una captura de pantalla.'
  if (!r.success || Object.keys(errores).length) return { ok: false, errores }
  return { ok: true, datos: { ...r.data, acompanantes: taller?.paraNinos ? r.data.acompanantes : [] } }
}

/** Multipart idéntico al formulario legacy (`POST /inscripciones`). */
export function formDataInscripcion(d: InscripcionInput, comprobante: File): FormData {
  const fd = new FormData()
  fd.append('taller_id', String(d.taller_id))
  fd.append('nombre', d.nombre)
  fd.append('edad', String(d.edad))
  fd.append('whatsapp', d.whatsapp)
  for (const a of d.acompanantes) fd.append('acompanantes', a)
  fd.append('comprobante', comprobante)
  return fd
}
