import { z } from 'zod'

const one = (v: unknown) => (Array.isArray(v) ? v[0] : v)

export const FiltrosPimSchema = z.object({
  q: z.preprocess(one, z.string().trim().max(80)).catch('').default(''),
  coleccion: z.preprocess(one, z.string().trim().max(80).optional()).catch(undefined),
  estado: z.preprocess(one, z.enum(['activos', 'inactivos', 'todos'])).catch('activos').default('activos'),
  calidad: z
    .preprocess(one, z.enum(['incompletos', 'foto', 'descripcion', 'costo', 'caracteristicas', 'medidas', 'clasificacion']).optional())
    .catch(undefined),
  orden: z.preprocess(one, z.enum(['nombre', 'completitud', 'precio'])).catch('nombre').default('nombre'),
  page: z.preprocess(one, z.coerce.number().int().min(1).max(10_000)).catch(1).default(1),
})
export type FiltrosPimUrl = z.infer<typeof FiltrosPimSchema>

export function parseFiltrosPim(sp: Record<string, string | string[] | undefined>): FiltrosPimUrl {
  return FiltrosPimSchema.parse(sp)
}

export function pimQuery(f: Partial<FiltrosPimUrl>): string {
  const p = new URLSearchParams()
  if (f.q) p.set('q', f.q)
  if (f.coleccion) p.set('coleccion', f.coleccion)
  if (f.estado && f.estado !== 'activos') p.set('estado', f.estado)
  if (f.calidad) p.set('calidad', f.calidad)
  if (f.orden && f.orden !== 'nombre') p.set('orden', f.orden)
  if (f.page && f.page > 1) p.set('page', String(f.page))
  const s = p.toString()
  return s ? `?${s}` : ''
}

export const PIM_PAGE_SIZE = 30
