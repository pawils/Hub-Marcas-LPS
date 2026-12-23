import { parseRouteId, serveLegacyFile } from '@/lib/legacy/binary-response'

/** Comprobante de un pago adicional (2° abono, pago final). */
export async function GET(_req: Request, ctx: RouteContext<'/admin/pedidos/[id]/pagos/[pagoId]/comprobante'>) {
  const { id, pagoId } = await ctx.params
  const pedidoId = parseRouteId(id)
  const pago = parseRouteId(pagoId)
  if (!pedidoId || !pago) return new Response('No encontrado.', { status: 404 })
  return serveLegacyFile(`pedidos/${pedidoId}/pagos/${pago}/comprobante`)
}
