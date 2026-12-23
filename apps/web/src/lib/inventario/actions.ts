'use server'

import { refresh, updateTag } from 'next/cache'
import { unstable_rethrow } from 'next/navigation'
import { z } from 'zod'
import { requireAuth } from '@/lib/auth/dal'
import { LegacyApiError } from '@/lib/legacy/client'
import { erpFetch } from '@/lib/legacy/erp'
import { TAG_CATALOGO } from '@/lib/tienda/api'
import type { ActionState } from '@/lib/pedidos/actions'
import { MovimientoResponseSchema } from './schema'

/**
 * Movimientos de inventario vía `POST /inventario/movimiento` del legacy.
 * Las ventas NO se registran a mano: las descuenta el checkout.
 * Toda merma o conteo exige un motivo (trazabilidad para auditoría).
 */
const MovimientoInput = z
  .object({
    producto_id: z.coerce.number().int().positive(),
    tipo_movimiento: z.enum(['entrada_mercaderia', 'recepcion_artesano', 'conteo_fisico', 'ajuste_merma']),
    cantidad: z.coerce.number().int('La cantidad debe ser un número entero.').min(0).max(100_000),
    costo_unitario: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? Number(v) : undefined))
      .pipe(z.number().min(0).max(100_000).optional()),
    motivo: z.string().trim().max(200),
  })
  .superRefine((v, ctx) => {
    if (v.tipo_movimiento !== 'conteo_fisico' && v.cantidad === 0) {
      ctx.addIssue({ code: 'custom', path: ['cantidad'], message: 'La cantidad debe ser mayor a 0.' })
    }
    if ((v.tipo_movimiento === 'ajuste_merma' || v.tipo_movimiento === 'conteo_fisico') && v.motivo.length < 3) {
      ctx.addIssue({ code: 'custom', path: ['motivo'], message: 'Indica el motivo (obligatorio en mermas y conteos).' })
    }
  })

export async function registrarMovimiento(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const auth = await requireAuth()
  const input = MovimientoInput.safeParse({
    producto_id: formData.get('producto_id'),
    tipo_movimiento: formData.get('tipo_movimiento'),
    cantidad: formData.get('cantidad'),
    costo_unitario: formData.get('costo_unitario') ?? undefined,
    motivo: formData.get('motivo') ?? '',
  })
  if (!input.success) return { ok: false, message: input.error.issues[0]?.message ?? 'Datos inválidos.', at: Date.now() }

  const { producto_id, tipo_movimiento, cantidad, costo_unitario, motivo } = input.data
  try {
    await erpFetch(auth, 'inventario/movimiento', {
      method: 'POST',
      // El legacy registra el usuario como 'admin'; dejamos el usuario real en el motivo (trazabilidad).
      json: { producto_id, tipo_movimiento, cantidad, costo_unitario, motivo_referencia: `${motivo || tipo_movimiento} · por ${auth.user.username}`.slice(0, 200) },
      schema: MovimientoResponseSchema,
    })
  } catch (err) {
    unstable_rethrow(err)
    if (err instanceof LegacyApiError && err.status < 500) return { ok: false, message: err.message, at: Date.now() }
    console.error('[inventario] movimiento fallido', err instanceof Error ? err.message : err)
    return { ok: false, message: 'No se pudo registrar el movimiento.', at: Date.now() }
  }
  updateTag(TAG_CATALOGO) // la tienda pública muestra el cambio al instante
  refresh()
  return { ok: true, message: 'Movimiento registrado en el kardex.', at: Date.now() }
}
