import 'server-only'
import { unstable_rethrow } from 'next/navigation'
import type { AuthContext } from '@/lib/auth/dal'
import { toItem } from '@/lib/inventario/domain'
import { erpFetch } from '@/lib/legacy/erp'
import { listPedidos } from '@/lib/pedidos/api'
import { listProductosPim } from '@/lib/pim/api'
import { toItemPim } from '@/lib/pim/domain'
import { listReclamos } from '@/lib/reclamaciones/api'
import type { ReclamoView } from '@/lib/reclamaciones/domain'
import { TalleresResponseSchema, type Taller } from './schema'

/** Fuente opcional: si falla, el panel sigue y la marca como "sin datos" (null), nunca como cero. */
async function opcional<T>(nombre: string, fn: () => Promise<T>): Promise<T | null> {
  try {
    return await fn()
  } catch (err) {
    unstable_rethrow(err)
    console.error(`[dashboard] fuente "${nombre}" no disponible`, err instanceof Error ? err.message : err)
    return null
  }
}

/**
 * Datos del Entorno General en paralelo. Solo endpoints de lectura sin efectos:
 * pedidos, `/productos/admin`, `/reclamaciones/admin` y `/talleres/admin`.
 */
export async function cargarPanel(auth: AuthContext) {
  const [pedidos, productos, reclamaciones, talleres] = await Promise.all([
    listPedidos(auth, {}),
    listProductosPim(auth),
    opcional<ReclamoView[]>('reclamaciones', async () => (await listReclamos(auth)).reclamos),
    opcional<Taller[]>('talleres', async () => (await erpFetch(auth, 'talleres/admin', { schema: TalleresResponseSchema })).talleres),
  ])
  return {
    pedidos,
    inventario: productos.map(toItem),
    pim: productos.map(toItemPim),
    reclamaciones,
    talleres,
  }
}
