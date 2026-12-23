import 'server-only'
import type { AuthContext } from '@/lib/auth/dal'
import { LegacyApiError } from '@/lib/legacy/client'
import { erpFetch } from '@/lib/legacy/erp'
import { FichaResponseSchema, ProductosInventarioResponseSchema } from './schema'

/** Productos con stock. Usa `/productos/admin` (solo lectura, sin efectos secundarios). */
export async function listProductosInventario(auth: AuthContext) {
  const { productos } = await erpFetch(auth, 'productos/admin', { schema: ProductosInventarioResponseSchema })
  return productos
}

/** Ficha y kardex (últimos 100 movimientos) de un producto; null si no existe. */
export async function getFichaProducto(auth: AuthContext, id: number) {
  try {
    const { producto, kardex } = await erpFetch(auth, `inventario/producto/${id}/ficha`, { schema: FichaResponseSchema })
    return { producto, kardex }
  } catch (err) {
    if (err instanceof LegacyApiError && (err.status === 404 || err.status === 400)) return null
    throw err
  }
}
