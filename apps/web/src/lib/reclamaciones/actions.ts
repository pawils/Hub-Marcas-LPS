'use server'

import { refresh } from 'next/cache'
import { redirect, unstable_rethrow } from 'next/navigation'
import { z } from 'zod'
import { requireAuth } from '@/lib/auth/dal'
import { LegacyApiError } from '@/lib/legacy/client'
import { erpFetch } from '@/lib/legacy/erp'
import { listReclamos } from './api'
import { ProveedorGuardadoSchema, ProveedorInput, RespuestaGuardadaSchema, RespuestaInput } from './schema'

export interface ReclamoState {
  ok?: boolean
  message?: string
  at?: number
}

function fallo(err: unknown, fallback: string): ReclamoState {
  unstable_rethrow(err)
  if (err instanceof LegacyApiError && err.status < 500) return { ok: false, message: err.message, at: Date.now() }
  console.error('[reclamaciones] escritura fallida', err instanceof Error ? err.message : err)
  return { ok: false, message: fallback, at: Date.now() }
}

const primerError = (e: z.ZodError) => e.issues[0]?.message ?? 'Datos inválidos.'

/** Estado actual en el servidor (no se confía en lo que muestra el formulario). */
async function estadoActual(auth: Awaited<ReturnType<typeof requireAuth>>, id: number) {
  const { reclamos } = await listReclamos(auth)
  return reclamos.find((r) => r.hoja.id === id)?.hoja.estado ?? null
}

/** Pasa un reclamo abierto a "en proceso" (o lo devuelve a pendiente). No envía correos. */
export async function cambiarEstadoReclamo(_prev: ReclamoState, formData: FormData): Promise<ReclamoState> {
  const auth = await requireAuth()
  const input = z
    .object({ id: z.coerce.number().int().positive(), estado: z.enum(['pendiente', 'en_proceso']) })
    .safeParse({ id: formData.get('id'), estado: formData.get('estado') })
  if (!input.success) return { ok: false, message: primerError(input.error), at: Date.now() }
  try {
    const actual = await estadoActual(auth, input.data.id)
    if (actual === null) return { ok: false, message: 'Hoja no encontrada.', at: Date.now() }
    if (actual === 'respondido') return { ok: false, message: 'Esta hoja ya fue respondida; su estado no se puede cambiar.', at: Date.now() }
    await erpFetch(auth, `reclamaciones/${input.data.id}/responder`, { method: 'PATCH', json: { estado: input.data.estado }, schema: RespuestaGuardadaSchema })
  } catch (err) {
    return fallo(err, 'No se pudo actualizar el estado.')
  }
  refresh()
  return { ok: true, message: input.data.estado === 'en_proceso' ? 'Marcado en proceso.' : 'Devuelto a pendiente.', at: Date.now() }
}

/**
 * Respuesta formal y definitiva. El legacy la envía por correo al consumidor:
 * se exige confirmación explícita y el formulario no se ofrece de nuevo una vez
 * respondido (evita correos duplicados).
 */
export async function responderReclamo(_prev: ReclamoState, formData: FormData): Promise<ReclamoState> {
  const auth = await requireAuth()
  const input = RespuestaInput.safeParse({ id: formData.get('id'), respuesta: formData.get('respuesta') ?? '', confirmar: formData.get('confirmar') })
  if (!input.success) return { ok: false, message: primerError(input.error), at: Date.now() }
  let enviado = false
  try {
    const actual = await estadoActual(auth, input.data.id)
    if (actual === null) return { ok: false, message: 'Hoja no encontrada.', at: Date.now() }
    if (actual === 'respondido') return { ok: false, message: 'Esta hoja ya fue respondida. No se envió un segundo correo.', at: Date.now() }
    const r = await erpFetch(auth, `reclamaciones/${input.data.id}/responder`, {
      method: 'PATCH',
      json: { estado: 'respondido', respuesta_proveedor: input.data.respuesta },
      schema: RespuestaGuardadaSchema,
    })
    enviado = r.emailResult?.sent === true
  } catch (err) {
    return fallo(err, 'No se pudo registrar la respuesta.')
  }
  // El formulario desaparece al quedar respondida: el resultado viaja en la URL.
  redirect(`/admin/reclamaciones/${input.data.id}?respuesta=${enviado ? 'enviada' : 'registrada'}`)
}

export async function guardarProveedor(_prev: ReclamoState, formData: FormData): Promise<ReclamoState> {
  const auth = await requireAuth()
  const input = ProveedorInput.safeParse(Object.fromEntries(['razon_social', 'ruc', 'direccion_fiscal', 'codigo_establecimiento', 'email_notif'].map((k) => [k, String(formData.get(k) ?? '')])))
  if (!input.success) return { ok: false, message: primerError(input.error), at: Date.now() }
  try {
    await erpFetch(auth, 'reclamaciones/config', { method: 'PATCH', json: input.data, schema: ProveedorGuardadoSchema })
  } catch (err) {
    return fallo(err, 'No se pudieron guardar los datos del proveedor.')
  }
  refresh()
  return { ok: true, message: 'Datos del proveedor actualizados. Se usarán en las nuevas hojas.', at: Date.now() }
}
