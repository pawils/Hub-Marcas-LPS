import 'server-only'
import type { AuthContext } from '@/lib/auth/dal'
import { erpFetch } from '@/lib/legacy/erp'
import { limaYmd } from '@/lib/pedidos/domain'
import { ordenarTalleres, tallerIdResolver, toInscripcionView, toTallerView, type InscripcionView, type TallerView } from './domain'
import { InscripcionesResponseSchema, TalleresResponseSchema } from './schema'

/** Talleres e inscripciones (solo lectura), con cobranza por taller. */
export async function cargarTalleres(auth: AuthContext): Promise<{ talleres: TallerView[]; inscripciones: InscripcionView[] }> {
  const [{ talleres }, { inscripciones }] = await Promise.all([
    erpFetch(auth, 'talleres/admin', { schema: TalleresResponseSchema }),
    erpFetch(auth, 'inscripciones', { schema: InscripcionesResponseSchema }),
  ])
  const tallerDe = tallerIdResolver(talleres)
  const vistas = inscripciones.map((i) => toInscripcionView(i, tallerDe(i)))
  const hoy = limaYmd(new Date())
  return { talleres: ordenarTalleres(talleres.map((t) => toTallerView(t, vistas, hoy))), inscripciones: vistas }
}
