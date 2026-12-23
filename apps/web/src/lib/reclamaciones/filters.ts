import { z } from 'zod'

const one = (v: unknown) => (Array.isArray(v) ? v[0] : v)

export const FiltrosReclamosSchema = z.object({
  q: z.preprocess(one, z.string().trim().max(80)).catch('').default(''),
  vista: z.preprocess(one, z.enum(['abiertos', 'respondidos', 'todos'])).catch('abiertos').default('abiertos'),
  tipo: z.preprocess(one, z.enum(['reclamo', 'queja']).optional()).catch(undefined),
})
export type FiltrosReclamosUrl = z.infer<typeof FiltrosReclamosSchema>

export const parseFiltrosReclamos = (sp: Record<string, string | string[] | undefined>) => FiltrosReclamosSchema.parse(sp)

export function reclamosQuery(f: Partial<FiltrosReclamosUrl>): string {
  const p = new URLSearchParams()
  if (f.q) p.set('q', f.q)
  if (f.vista && f.vista !== 'abiertos') p.set('vista', f.vista)
  if (f.tipo) p.set('tipo', f.tipo)
  const s = p.toString()
  return s ? `?${s}` : ''
}
