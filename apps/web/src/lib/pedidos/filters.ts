import { z } from 'zod'
import { ESTADOS_PAGO, ESTADOS_PEDIDO, TIPOS_ENTREGA } from './schema'

/**
 * Filtros del listado de pedidos, sincronizados con la URL
 * (`/admin/pedidos?vista=activos&pago=parcial&q=borgona&page=2`).
 * Cualquier valor manipulado o desconocido cae al valor por defecto (`catch`),
 * así un enlace roto nunca rompe la página.
 */

const one = (v: unknown) => (Array.isArray(v) ? v[0] : v)

export const FiltrosSchema = z.object({
  q: z.preprocess(one, z.string().trim().max(80)).catch('').default(''),
  vista: z.preprocess(one, z.enum(['activos', 'archivados', 'todos'])).catch('activos').default('activos'),
  estado: z.preprocess(one, z.enum(ESTADOS_PEDIDO).optional()).catch(undefined),
  pago: z.preprocess(one, z.enum(ESTADOS_PAGO).optional()).catch(undefined),
  entrega: z.preprocess(one, z.enum(TIPOS_ENTREGA).optional()).catch(undefined),
  voucher: z.preprocess(one, z.enum(['verificado', 'alertas', 'pendiente']).optional()).catch(undefined),
  saldo: z.preprocess((v) => one(v) === '1', z.boolean()).catch(false),
  orden: z.preprocess(one, z.enum(['recientes', 'antiguos', 'saldo'])).catch('recientes').default('recientes'),
  page: z.preprocess(one, z.coerce.number().int().min(1).max(10_000)).catch(1).default(1),
})
export type Filtros = z.infer<typeof FiltrosSchema>

export type SearchParams = Record<string, string | string[] | undefined>

export function parseFiltros(sp: SearchParams): Filtros {
  return FiltrosSchema.parse(sp)
}

/** Serializa solo lo que difiere del valor por defecto (URLs cortas y compartibles). */
export function filtrosToQuery(f: Partial<Filtros>): string {
  const p = new URLSearchParams()
  if (f.q) p.set('q', f.q)
  if (f.vista && f.vista !== 'activos') p.set('vista', f.vista)
  if (f.estado) p.set('estado', f.estado)
  if (f.pago) p.set('pago', f.pago)
  if (f.entrega) p.set('entrega', f.entrega)
  if (f.voucher) p.set('voucher', f.voucher)
  if (f.saldo) p.set('saldo', '1')
  if (f.orden && f.orden !== 'recientes') p.set('orden', f.orden)
  if (f.page && f.page > 1) p.set('page', String(f.page))
  const s = p.toString()
  return s ? `?${s}` : ''
}

export const PAGE_SIZE = 25
