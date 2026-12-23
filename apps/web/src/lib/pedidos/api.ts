import 'server-only'
import type { AuthContext } from '@/lib/auth/dal'
import { erpFetch } from '@/lib/legacy/erp'
import { buildCatalogIndex, toPedidoView, type CatalogIndex, type PedidoView } from './domain'
import type { Filtros } from './filters'
import { PagosResponseSchema, PedidosResponseSchema, ProductosResponseSchema, type PagoAdicional } from './schema'

/**
 * Acceso a datos de Pedidos vía el BFF. Todas las funciones reciben el
 * `AuthContext` ya validado por `requireAuth()`: aquí no se decide quién
 * puede ver qué, solo se consulta con el token del usuario.
 */

async function getCatalogIndex(auth: AuthContext): Promise<CatalogIndex> {
  const { productos } = await erpFetch(auth, 'productos/admin', { schema: ProductosResponseSchema })
  return buildCatalogIndex(productos)
}

/**
 * Pedidos con nombres de producto actuales. Los filtros estructurados se
 * resuelven en SQL en el legacy; búsqueda libre, vista y orden en el BFF
 * (la búsqueda necesita los nombres actuales del catálogo).
 *
 * TODO(etapa 6): endpoint v2 con paginación por cursor en SQL. Hoy el legacy
 * devuelve todos los pedidos del negocio (52 en dic-2026), suficiente por ahora.
 */
export async function listPedidos(auth: AuthContext, f: Pick<Filtros, 'estado' | 'pago' | 'entrega' | 'voucher'>): Promise<PedidoView[]> {
  const [{ pedidos }, catalog] = await Promise.all([
    erpFetch(auth, 'pedidos', {
      schema: PedidosResponseSchema,
      query: { estado_pedido: f.estado, estado_pago: f.pago, tipo_entrega: f.entrega, voucher_ia: f.voucher },
    }),
    getCatalogIndex(auth),
  ])
  return pedidos.map((p) => toPedidoView(p, catalog))
}

/**
 * Un pedido por id. El legacy no tiene `GET /pedidos/:id`, así que se filtra
 * la lista (con la regla de "no modificar endpoints legacy").
 * TODO(etapa 6): endpoint de detalle propio.
 */
export async function getPedido(auth: AuthContext, id: number): Promise<PedidoView | null> {
  const todos = await listPedidos(auth, {})
  return todos.find((p) => p.id === id) ?? null
}

export async function listPagosAdicionales(auth: AuthContext, id: number): Promise<PagoAdicional[]> {
  const { pagos } = await erpFetch(auth, `pedidos/${id}/pagos`, { schema: PagosResponseSchema })
  return pagos
}
