import { z } from 'zod'

const one = (v: unknown) => (Array.isArray(v) ? v[0] : v)

/** Filtros del inventario en la URL; valores inválidos caen al defecto. */
export const FiltrosInventarioSchema = z.object({
  q: z.preprocess(one, z.string().trim().max(80)).catch('').default(''),
  estado: z.preprocess(one, z.enum(['ok', 'bajo', 'agotado', 'preventa', 'inactivo']).optional()).catch(undefined),
  linea: z.preprocess(one, z.string().trim().max(80).optional()).catch(undefined),
  orden: z.preprocess(one, z.enum(['nombre', 'stock', 'valor'])).catch('nombre').default('nombre'),
  inactivos: z.preprocess((v) => one(v) === '1', z.boolean()).catch(false),
  page: z.preprocess(one, z.coerce.number().int().min(1).max(10_000)).catch(1).default(1),
})
export type FiltrosInventarioUrl = z.infer<typeof FiltrosInventarioSchema>

export function parseFiltrosInventario(sp: Record<string, string | string[] | undefined>): FiltrosInventarioUrl {
  return FiltrosInventarioSchema.parse(sp)
}

export function inventarioQuery(f: Partial<FiltrosInventarioUrl>): string {
  const p = new URLSearchParams()
  if (f.q) p.set('q', f.q)
  if (f.estado) p.set('estado', f.estado)
  if (f.linea) p.set('linea', f.linea)
  if (f.orden && f.orden !== 'nombre') p.set('orden', f.orden)
  if (f.inactivos) p.set('inactivos', '1')
  if (f.page && f.page > 1) p.set('page', String(f.page))
  const s = p.toString()
  return s ? `?${s}` : ''
}

export const INVENTARIO_PAGE_SIZE = 30
