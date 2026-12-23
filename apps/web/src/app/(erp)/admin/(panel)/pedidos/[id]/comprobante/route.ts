import { parseRouteId, serveLegacyFile } from '@/lib/legacy/binary-response'

/** Comprobante del pago inicial (Yape/Plin) de un pedido. */
export async function GET(_req: Request, ctx: RouteContext<'/admin/pedidos/[id]/comprobante'>) {
  const id = parseRouteId((await ctx.params).id)
  if (!id) return new Response('No encontrado.', { status: 404 })
  return serveLegacyFile(`pedidos/${id}/comprobante`)
}
