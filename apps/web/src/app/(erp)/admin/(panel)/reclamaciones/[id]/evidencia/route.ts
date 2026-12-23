import { parseRouteId, serveLegacyFile } from '@/lib/legacy/binary-response'

/** Imagen de evidencia adjuntada por el consumidor (solo imágenes, CSP sandbox). */
export async function GET(_req: Request, ctx: RouteContext<'/admin/reclamaciones/[id]/evidencia'>) {
  const id = parseRouteId((await ctx.params).id)
  if (!id) return new Response('No encontrado.', { status: 404 })
  return serveLegacyFile(`reclamaciones/${id}/evidencia`, { allowed: /^image\/(jpeg|png|webp|gif|heic|heif)$/ })
}
