import 'server-only'
import type { AuthContext } from '@/lib/auth/dal'
import { erpFetch } from '@/lib/legacy/erp'
import { limaYmd } from '@/lib/pedidos/domain'
import { toReclamoView, type ReclamoView } from './domain'
import { ReclamacionesAdminSchema, type Proveedor } from './schema'

/** Libro de Reclamaciones (solo lectura) con plazos recalculados en el BFF. */
export async function listReclamos(auth: AuthContext): Promise<{ proveedor: Proveedor; reclamos: ReclamoView[] }> {
  const data = await erpFetch(auth, 'reclamaciones/admin', { schema: ReclamacionesAdminSchema })
  const hoy = limaYmd(new Date())
  return { proveedor: data.proveedor, reclamos: data.reclamaciones.map((h) => toReclamoView(h, hoy)) }
}
