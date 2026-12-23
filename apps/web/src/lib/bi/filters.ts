import { z } from 'zod'
import { PERIODOS } from './domain'

const one = (v: unknown) => (Array.isArray(v) ? v[0] : v)

export const FiltrosBiSchema = z.object({
  periodo: z.preprocess(one, z.enum(PERIODOS)).catch('mes').default('mes'),
  agrupar: z.preprocess(one, z.enum(['linea', 'coleccion'])).catch('linea').default('linea'),
})
export type FiltrosBi = z.infer<typeof FiltrosBiSchema>

export const parseFiltrosBi = (sp: Record<string, string | string[] | undefined>) => FiltrosBiSchema.parse(sp)

export function biQuery(f: Partial<FiltrosBi>): string {
  const p = new URLSearchParams()
  if (f.periodo && f.periodo !== 'mes') p.set('periodo', f.periodo)
  if (f.agrupar && f.agrupar !== 'linea') p.set('agrupar', f.agrupar)
  const s = p.toString()
  return s ? `?${s}` : ''
}
