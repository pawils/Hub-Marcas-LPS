import { z } from 'zod'
import { ESTADOS_PAGO_INSCRIPCION } from './schema'

const one = (v: unknown) => (Array.isArray(v) ? v[0] : v)

export const FiltrosInscripcionesSchema = z.object({
  q: z.preprocess(one, z.string().trim().max(80)).catch('').default(''),
  taller: z.preprocess(one, z.coerce.number().int().positive().optional()).catch(undefined),
  pago: z.preprocess(one, z.enum(ESTADOS_PAGO_INSCRIPCION).optional()).catch(undefined),
  page: z.preprocess(one, z.coerce.number().int().min(1).max(10_000)).catch(1).default(1),
})
export type FiltrosInscripcionesUrl = z.infer<typeof FiltrosInscripcionesSchema>

export const parseFiltrosInscripciones = (sp: Record<string, string | string[] | undefined>) => FiltrosInscripcionesSchema.parse(sp)

export function inscripcionesQuery(f: Partial<FiltrosInscripcionesUrl>): string {
  const p = new URLSearchParams()
  if (f.q) p.set('q', f.q)
  if (f.taller) p.set('taller', String(f.taller))
  if (f.pago) p.set('pago', f.pago)
  if (f.page && f.page > 1) p.set('page', String(f.page))
  const s = p.toString()
  return s ? `?${s}` : ''
}

export const INSCRIPCIONES_PAGE_SIZE = 30
