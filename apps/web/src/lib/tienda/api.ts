import 'server-only'
import { cacheLife, cacheTag } from 'next/cache'
import { legacyFetch, negocioPath } from '@/lib/legacy/client'
import { limaYmd } from '@/lib/pedidos/domain'
import { toProductoTienda, type ProductoTienda } from './domain'
import { CheckoutConfigSchema, PausadosSchema, ProductosPublicosSchema } from './schema'
import { aTallerPublico, TalleresPublicosSchema, type TallerPublico } from './experiencias'
import { ProveedorPublicoSchema } from './reclamaciones'

export const TAG_CATALOGO = 'catalogo'
export const TAG_TALLERES = 'talleres'

export type Catalogo = { ok: true; productos: ProductoTienda[] } | { ok: false }

/**
 * Catálogo público, en caché (~1 min) y etiquetado: el PIM lo invalida al guardar.
 * Respeta los productos "pausados" del legacy (activos en BD pero ocultos en la tienda).
 * Si el legacy no responde, devuelve `{ ok: false }` con vida corta: la página
 * muestra un aviso y se vuelve a intentar en la siguiente visita (nunca rompe el build).
 */
export async function obtenerCatalogo(): Promise<Catalogo> {
  'use cache'
  cacheTag(TAG_CATALOGO)
  try {
    const [{ productos }, pausados] = await Promise.all([
      legacyFetch(negocioPath('productos'), { schema: ProductosPublicosSchema }),
      legacyFetch(negocioPath('productos-estaticos-pausados'), { schema: PausadosSchema }).catch(() => ({ slugs: [] as string[] })),
    ])
    const ocultos = new Set(pausados.slugs.map((s) => s.toLowerCase()))
    cacheLife('minutes')
    const hoy = limaYmd(new Date())
    return { ok: true, productos: productos.filter((p) => !ocultos.has(p.slug.toLowerCase())).map((p) => toProductoTienda(p, hoy)) }
  } catch (err) {
    console.error('[tienda] catálogo no disponible', err instanceof Error ? err.message : err)
    cacheLife('seconds')
    return { ok: false }
  }
}

/** ¿Está activo Mercado Pago? (`GET /checkout/config`). Ante error: solo Yape/Plin. */
export async function obtenerConfigCheckout(): Promise<{ mpHabilitado: boolean }> {
  'use cache'
  try {
    const cfg = await legacyFetch(negocioPath('checkout/config'), { schema: CheckoutConfigSchema })
    cacheLife('minutes')
    return { mpHabilitado: cfg.mp_habilitado }
  } catch {
    cacheLife('seconds')
    return { mpHabilitado: false }
  }
}

/** Datos del proveedor para el encabezado de la Hoja de Reclamación (Anexo I). */
export async function obtenerProveedor(): Promise<{ razon_social: string; ruc: string; direccion_fiscal: string; codigo_establecimiento: string } | null> {
  'use cache'
  try {
    const { proveedor: p } = await legacyFetch(negocioPath('reclamaciones/proveedor'), { schema: ProveedorPublicoSchema })
    cacheLife('minutes')
    return { razon_social: p.razon_social, ruc: p.ruc, direccion_fiscal: p.direccion_fiscal, codigo_establecimiento: p.codigo_establecimiento }
  } catch {
    cacheLife('seconds')
    return null
  }
}

/** Talleres abiertos (`GET /talleres`: activos y desde hace 2 días). El ERP invalida el tag al guardar. */
export async function obtenerTalleres(): Promise<{ ok: true; talleres: TallerPublico[] } | { ok: false }> {
  'use cache'
  cacheTag(TAG_TALLERES)
  try {
    const { talleres } = await legacyFetch(negocioPath('talleres'), { schema: TalleresPublicosSchema })
    cacheLife('minutes')
    const hoy = limaYmd(new Date())
    return { ok: true, talleres: talleres.map(aTallerPublico).filter((t) => t.fecha >= hoy) }
  } catch {
    cacheLife('seconds')
    return { ok: false }
  }
}
