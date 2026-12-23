import 'server-only'
import type { AuthContext } from '@/lib/auth/dal'
import { erpFetch } from '@/lib/legacy/erp'
import { ProductosPimResponseSchema, type ProductoPim } from './schema'

/** Catálogo completo (activos e inactivos) desde `/productos/admin` (solo lectura). */
export async function listProductosPim(auth: AuthContext): Promise<ProductoPim[]> {
  const { productos } = await erpFetch(auth, 'productos/admin', { schema: ProductosPimResponseSchema })
  return productos
}

/** El legacy no tiene GET por id: se toma del catálogo. TODO(etapa 6): endpoint de detalle. */
export async function getProductoPim(auth: AuthContext, id: number): Promise<ProductoPim | null> {
  return (await listProductosPim(auth)).find((p) => p.id === id) ?? null
}
