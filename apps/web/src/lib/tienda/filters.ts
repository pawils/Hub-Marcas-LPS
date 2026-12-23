import { z } from 'zod'
import { CATEGORIAS, ORDENES, RANGOS_PRECIO, type FiltrosCatalogo } from './domain'

const one = (v: unknown) => (Array.isArray(v) ? v[0] : v)
const claves = <T extends object>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]]

const FiltrosSchema = z.object({
  q: z.preprocess(one, z.string().trim().max(80).optional()).catch(undefined),
  categoria: z.preprocess(one, z.enum(claves(CATEGORIAS)).optional()).catch(undefined),
  coleccion: z.preprocess(one, z.string().trim().max(80).optional()).catch(undefined),
  entrega: z.preprocess(one, z.enum(['stock', 'preventa']).optional()).catch(undefined),
  precio: z.preprocess(one, z.enum(claves(RANGOS_PRECIO)).optional()).catch(undefined),
  orden: z.preprocess(one, z.enum(claves(ORDENES)).optional()).catch(undefined),
})

export function parseFiltrosCatalogo(sp: Record<string, string | string[] | undefined>): FiltrosCatalogo {
  const f = FiltrosSchema.parse(sp)
  return { ...f, q: f.q || undefined, coleccion: f.coleccion || undefined }
}

/** URL del catálogo con los filtros dados (sin valores por defecto). */
export function catalogoHref(f: FiltrosCatalogo): string {
  const p = new URLSearchParams()
  for (const [k, v] of Object.entries(f)) if (v && !(k === 'orden' && v === 'recomendados')) p.set(k, String(v))
  const s = p.toString()
  return `/${s ? `?${s}` : ''}#catalogo`
}
