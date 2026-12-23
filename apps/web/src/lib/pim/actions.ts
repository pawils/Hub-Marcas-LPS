'use server'

import { refresh, updateTag } from 'next/cache'
import { redirect, unstable_rethrow } from 'next/navigation'
import { z } from 'zod'
import { requireAuth } from '@/lib/auth/dal'
import { LegacyApiError } from '@/lib/legacy/client'
import { erpFetch } from '@/lib/legacy/erp'
import { TAG_CATALOGO } from '@/lib/tienda/api'
import { getProductoPim } from './api'
import { FichaInput, ProductoGuardadoSchema, type FichaData } from './schema'

/**
 * Escrituras del PIM sobre `POST /productos` y `PATCH /productos/:id` del legacy.
 * No se envían stock (lo maneja el kardex) ni SKU/EAN (el legacy los asigna al
 * crear y quedan fijos para no romper el vínculo con pedidos).
 * No se expone el borrado: un producto se desactiva (reversible).
 */

export interface FichaState {
  ok?: boolean
  message?: string
  errors?: Partial<Record<keyof FichaData, string>>
  at?: number
}

function leerFicha(formData: FormData) {
  const raw = Object.fromEntries(
    [...formData.entries()].filter(([, v]) => typeof v === 'string'),
  ) as Record<string, string>
  return FichaInput.safeParse(raw)
}

function erroresDe(error: z.ZodError): FichaState {
  const errors: FichaState['errors'] = {}
  for (const issue of error.issues) {
    const key = issue.path[0] as keyof FichaData | undefined
    if (key && !errors[key]) errors[key] = issue.message
  }
  return { ok: false, message: 'Revisa los campos marcados.', errors, at: Date.now() }
}

/** Cuerpo para el legacy. Los vacíos se envían como '' o null para limpiar el campo. */
function payload(d: FichaData, preventaActual?: boolean) {
  return {
    nombre: d.nombre,
    descripcion: d.descripcion || null,
    precio: d.precio,
    precio_oferta: d.precio_oferta && d.precio_oferta > 0 ? d.precio_oferta : '',
    etiqueta_promo: d.etiqueta_promo,
    // NOT NULL en la BD: "sin costo" se guarda como 0 (igual que el alta del legacy).
    costo_artesano: d.costo_artesano ?? 0,
    linea: d.linea,
    sublinea: d.sublinea,
    coleccion: d.coleccion,
    tipo_producto: d.tipo_producto,
    modelo: d.modelo,
    color: d.color,
    tamano_dimensiones: d.tamano_dimensiones,
    caracteristicas: d.caracteristicas,
    stock_minimo: d.stock_minimo,
    // Solo se envía si cambia: el legacy reescribe la política al recibirlo
    // ('agotado' y 'compra_directa' son equivalentes; no se tocan sin motivo).
    ...(preventaActual === undefined || preventaActual !== d.vender_sin_stock ? { vender_sin_stock: d.vender_sin_stock } : {}),
    fecha_entrega_estimada: d.vender_sin_stock ? d.fecha_entrega_estimada : null,
    activo: d.activo,
  }
}

function fallo(err: unknown, fallback: string): FichaState {
  unstable_rethrow(err)
  if (err instanceof LegacyApiError && err.status < 500) return { ok: false, message: err.message, at: Date.now() }
  console.error('[pim] escritura fallida', err instanceof Error ? err.message : err)
  return { ok: false, message: fallback, at: Date.now() }
}

const Id = z.coerce.number().int().positive()

export async function guardarFicha(_prev: FichaState, formData: FormData): Promise<FichaState> {
  const auth = await requireAuth()
  const id = Id.safeParse(formData.get('id'))
  if (!id.success) return { ok: false, message: 'Producto inválido.', at: Date.now() }
  const input = leerFicha(formData)
  if (!input.success) return erroresDe(input.error)
  try {
    const preventaActual = formData.get('preventa_actual') === 'true'
    await erpFetch(auth, `productos/${id.data}`, { method: 'PATCH', json: payload(input.data, preventaActual), schema: ProductoGuardadoSchema })
  } catch (err) {
    return fallo(err, 'No se pudo guardar la ficha.')
  }
  updateTag(TAG_CATALOGO) // la tienda pública muestra el cambio al instante
  refresh()
  return { ok: true, message: 'Ficha guardada. La tienda refleja los cambios al instante.', at: Date.now() }
}

export async function crearProducto(_prev: FichaState, formData: FormData): Promise<FichaState> {
  const auth = await requireAuth()
  const input = leerFicha(formData)
  if (!input.success) return erroresDe(input.error)
  let nuevoId: number
  try {
    const { producto } = await erpFetch(auth, 'productos', {
      method: 'POST',
      // Stock inicial 0: las unidades entran por Inventario (queda en el kardex).
      json: { ...payload(input.data), stock_actual: 0 },
      schema: ProductoGuardadoSchema,
    })
    nuevoId = producto.id
    // El alta del legacy no recibe `activo`: si se creó como inactivo, se aplica después.
    if (!input.data.activo) {
      await erpFetch(auth, `productos/${nuevoId}`, { method: 'PATCH', json: { activo: false }, schema: ProductoGuardadoSchema })
    }
  } catch (err) {
    return fallo(err, 'No se pudo crear el producto.')
  }
  updateTag(TAG_CATALOGO)
  redirect(`/admin/pim/${nuevoId}?creado=1`)
}

// ── Fotos ────────────────────────────────────────────────────────────────────

const MAX_FOTOS = 6
const MAX_FOTO_BYTES = 3 * 1024 * 1024

/** Verifica la firma real del archivo (no confía en el tipo que declara el navegador). */
async function tipoReal(file: File): Promise<'image/webp' | 'image/jpeg' | 'image/png' | null> {
  const b = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg'
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png'
  const ascii = (from: number, to: number) => String.fromCharCode(...b.slice(from, to))
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp'
  return null
}

/**
 * Reemplaza la galería: `conservar` (URLs actuales en el orden deseado) + fotos
 * nuevas. Solo se aceptan URLs que el producto ya tiene, para que nadie pueda
 * inyectar imágenes externas (rastreadores, phishing) en la tienda.
 */
export async function actualizarFotos(_prev: FichaState, formData: FormData): Promise<FichaState> {
  const auth = await requireAuth()
  const id = Id.safeParse(formData.get('id'))
  if (!id.success) return { ok: false, message: 'Producto inválido.', at: Date.now() }

  let conservar: string[]
  try {
    conservar = z.array(z.string().max(300)).max(MAX_FOTOS).parse(JSON.parse(String(formData.get('conservar') ?? '[]')))
  } catch {
    return { ok: false, message: 'Lista de fotos inválida.', at: Date.now() }
  }
  const nuevas = formData.getAll('fotos').filter((f): f is File => f instanceof File && f.size > 0)
  if (conservar.length + nuevas.length > MAX_FOTOS) return { ok: false, message: `Máximo ${MAX_FOTOS} fotos por producto.`, at: Date.now() }
  if (conservar.length + nuevas.length === 0) return { ok: false, message: 'El producto debe tener al menos una foto.', at: Date.now() }

  const fd = new FormData()
  for (const [n, file] of nuevas.entries()) {
    if (file.size > MAX_FOTO_BYTES) return { ok: false, message: 'Cada foto debe pesar menos de 3 MB.', at: Date.now() }
    const tipo = await tipoReal(file)
    if (!tipo) return { ok: false, message: 'Solo se aceptan fotos JPG, PNG o WEBP.', at: Date.now() }
    fd.append('imagenes', new Blob([await file.arrayBuffer()], { type: tipo }), `foto-${n}.${tipo.split('/')[1]}`)
  }

  try {
    const producto = await getProductoPim(auth, id.data)
    if (!producto) return { ok: false, message: 'Producto no encontrado.', at: Date.now() }
    const actuales = new Set(producto.imagenes ?? [])
    if (conservar.some((u) => !actuales.has(u))) return { ok: false, message: 'Las fotos cambiaron mientras editabas. Recarga la página.', at: Date.now() }
    fd.set('imagenes_existentes', JSON.stringify(conservar))
    await erpFetch(auth, `productos/${id.data}`, { method: 'PATCH', formData: fd, schema: ProductoGuardadoSchema })
  } catch (err) {
    return fallo(err, 'No se pudieron guardar las fotos.')
  }
  updateTag(TAG_CATALOGO) // la tienda pública muestra el cambio al instante
  refresh()
  return { ok: true, message: 'Fotos actualizadas.', at: Date.now() }
}
