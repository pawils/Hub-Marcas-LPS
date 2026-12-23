'use server'

import { refresh } from 'next/cache'
import { unstable_rethrow } from 'next/navigation'
import { z } from 'zod'
import { requireAuth } from '@/lib/auth/dal'
import { LegacyApiError } from '@/lib/legacy/client'
import { erpFetch } from '@/lib/legacy/erp'
import { ESTADOS_PAGO, ESTADOS_PEDIDO, METODOS_PAGO, PedidoActualizadoSchema } from './schema'

/**
 * Escrituras del módulo Pedidos. Reglas comunes:
 * - `requireAuth()` en cada acción (las Server Actions son endpoints públicos).
 * - Entrada validada con Zod; nunca se reenvía el FormData crudo al legacy.
 * - Solo se usa `PATCH /pedidos/:id` del legacy, sin modificarlo.
 * - CSRF: Next.js compara Origin/Host en cada Server Action.
 */

export interface ActionState {
  ok?: boolean
  message?: string
  /** Marca de tiempo para que la interfaz detecte una respuesta nueva. */
  at?: number
}

const PedidoId = z.coerce.number().int().positive().max(2_147_483_647)

async function patchPedido(id: number, body: Record<string, unknown>) {
  const auth = await requireAuth()
  await erpFetch(auth, `pedidos/${id}`, { method: 'PATCH', json: body, schema: PedidoActualizadoSchema })
}

function fail(err: unknown, fallback: string): ActionState {
  // Redirecciones internas de Next (p. ej. sesión expirada → login) deben propagarse.
  unstable_rethrow(err)
  if (err instanceof LegacyApiError && err.status < 500) return { ok: false, message: err.message, at: Date.now() }
  console.error('[pedidos] acción fallida', err instanceof Error ? err.message : err)
  return { ok: false, message: fallback, at: Date.now() }
}

// ── Cambio de estado masivo ─────────────────────────────────────────────────

/** La cancelación no se permite en lote: se hace pedido por pedido, con confirmación. */
const EstadoMasivo = z.enum(ESTADOS_PEDIDO).exclude(['cancelado'])

const CambioMasivoInput = z.object({
  ids: z.array(PedidoId).min(1, 'Selecciona al menos un pedido.').max(50, 'Máximo 50 pedidos por operación.'),
  estado: EstadoMasivo,
})

export async function cambiarEstadoMasivo(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAuth()
  const input = CambioMasivoInput.safeParse({ ids: formData.getAll('ids'), estado: formData.get('estado') })
  if (!input.success) return { ok: false, message: input.error.issues[0]?.message ?? 'Datos inválidos.', at: Date.now() }

  const ids = [...new Set(input.data.ids)]
  let okCount = 0
  const fallidos: number[] = []
  // Secuencial a propósito: no saturar al legacy ni a su pool de conexiones.
  for (const id of ids) {
    try {
      await patchPedido(id, { estado_pedido: input.data.estado })
      okCount++
    } catch (err) {
      unstable_rethrow(err)
      fallidos.push(id)
    }
  }
  refresh()
  if (fallidos.length === 0) {
    return { ok: true, message: `${okCount} ${okCount === 1 ? 'pedido actualizado' : 'pedidos actualizados'}.`, at: Date.now() }
  }
  return { ok: false, message: `${okCount} actualizados, ${fallidos.length} con error. Revisa e inténtalo de nuevo.`, at: Date.now() }
}

// ── Detalle: estado, despacho, pago y notas ─────────────────────────────────

const EstadoInput = z.object({
  id: PedidoId,
  estado: z.enum(ESTADOS_PEDIDO),
  confirmar: z.string().optional(),
})

export async function cambiarEstado(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const input = EstadoInput.safeParse(Object.fromEntries(formData))
  if (!input.success) return { ok: false, message: 'Estado inválido.', at: Date.now() }
  if (input.data.estado === 'cancelado' && input.data.confirmar !== 'si') {
    return { ok: false, message: 'Marca la casilla de confirmación para cancelar el pedido.', at: Date.now() }
  }
  try {
    await patchPedido(input.data.id, { estado_pedido: input.data.estado })
  } catch (err) {
    return fail(err, 'No se pudo cambiar el estado.')
  }
  refresh()
  return { ok: true, message: 'Estado actualizado.', at: Date.now() }
}

const DespachoInput = z.object({
  id: PedidoId,
  empresa: z.string().trim().min(2, 'Indica la empresa de envío.').max(60),
  guia: z.string().trim().max(60).optional().transform((v) => v || null),
})

/** Marca el pedido como enviado y registra courier y guía. El legacy notifica al comprador. */
export async function registrarDespacho(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const input = DespachoInput.safeParse(Object.fromEntries(formData))
  if (!input.success) return { ok: false, message: input.error.issues[0]?.message ?? 'Datos inválidos.', at: Date.now() }
  try {
    await patchPedido(input.data.id, { estado_pedido: 'enviado', empresa_envio: input.data.empresa, guia_envio: input.data.guia })
  } catch (err) {
    return fail(err, 'No se pudo registrar el despacho.')
  }
  refresh()
  return { ok: true, message: 'Despacho registrado.', at: Date.now() }
}

const PagoInput = z.object({
  id: PedidoId,
  estado_pago: z.enum(ESTADOS_PAGO),
  monto: z.coerce.number().min(0, 'El monto no puede ser negativo.').max(100_000, 'Monto fuera de rango.'),
})

export async function actualizarPago(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const input = PagoInput.safeParse(Object.fromEntries(formData))
  if (!input.success) return { ok: false, message: input.error.issues[0]?.message ?? 'Datos inválidos.', at: Date.now() }
  // Redondeo a céntimos antes de enviar: el legacy guarda NUMERIC(10,2).
  const monto = Math.round(input.data.monto * 100) / 100
  try {
    await patchPedido(input.data.id, { estado_pago: input.data.estado_pago, monto_pagado: monto })
  } catch (err) {
    return fail(err, 'No se pudo actualizar el pago.')
  }
  refresh()
  return { ok: true, message: 'Pago actualizado.', at: Date.now() }
}

const NotasInput = z.object({ id: PedidoId, notas: z.string().max(2000, 'Máximo 2000 caracteres.') })

export async function guardarNotas(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const input = NotasInput.safeParse(Object.fromEntries(formData))
  if (!input.success) return { ok: false, message: input.error.issues[0]?.message ?? 'Datos inválidos.', at: Date.now() }
  try {
    await patchPedido(input.data.id, { notas: input.data.notas.trim() })
  } catch (err) {
    return fail(err, 'No se pudieron guardar las notas.')
  }
  refresh()
  return { ok: true, message: 'Notas guardadas.', at: Date.now() }
}

// ── Abonos (2° pago, 3° pago final…) ────────────────────────────────────────

const TIPOS_COMPROBANTE = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif'])
const MAX_COMPROBANTE = 5 * 1024 * 1024 // límite del legacy

const AbonoInput = z.object({
  id: PedidoId,
  numero_pago: z.coerce.number().int().min(2).max(10),
  monto: z.coerce.number().positive('Ingresa el monto del abono.').max(100_000, 'Monto fuera de rango.'),
  metodo_pago: z.enum(METODOS_PAGO),
  nota: z.string().trim().max(300, 'Máximo 300 caracteres.').optional().default(''),
})

const AbonoResponse = z.object({ success: z.literal(true), pago: z.object({ id: z.number() }).loose() }).loose()

/**
 * Registra un abono con `POST /pedidos/:id/pagos` del legacy, que lo guarda en
 * el historial de pagos y lo SUMA al pagado (y marca "completo" al llegar al
 * total). Es la forma correcta de registrar pagos hechos por WhatsApp.
 */
export async function registrarAbono(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const auth = await requireAuth()
  const input = AbonoInput.safeParse({
    id: formData.get('id'),
    numero_pago: formData.get('numero_pago'),
    monto: formData.get('monto'),
    metodo_pago: formData.get('metodo_pago'),
    nota: formData.get('nota') ?? '',
  })
  if (!input.success) return { ok: false, message: input.error.issues[0]?.message ?? 'Datos inválidos.', at: Date.now() }

  const archivo = formData.get('comprobante')
  const file = archivo instanceof File && archivo.size > 0 ? archivo : null
  if (file && !TIPOS_COMPROBANTE.has(file.type)) return { ok: false, message: 'El comprobante debe ser una imagen (JPG, PNG, WEBP o HEIC).', at: Date.now() }
  if (file && file.size > MAX_COMPROBANTE) return { ok: false, message: 'El comprobante supera los 5 MB.', at: Date.now() }

  const { id, numero_pago, monto, metodo_pago, nota } = input.data
  const fd = new FormData()
  fd.set('numero_pago', String(numero_pago))
  fd.set('etiqueta', numero_pago === 2 ? '2° Pago (Abono)' : `${numero_pago}° Pago`)
  fd.set('monto', (Math.round(monto * 100) / 100).toFixed(2))
  fd.set('metodo_pago', metodo_pago)
  fd.set('nota', nota)
  fd.set('sumar_al_total', 'true')
  // Nombre genérico: no se reenvía el nombre del archivo del usuario.
  if (file) fd.set('comprobante', file, `comprobante.${file.type.split('/')[1]}`)

  try {
    await erpFetch(auth, `pedidos/${id}/pagos`, { method: 'POST', formData: fd, schema: AbonoResponse })
  } catch (err) {
    return fail(err, 'No se pudo registrar el abono.')
  }
  refresh()
  return { ok: true, message: `Abono de S/ ${monto.toFixed(2)} registrado.`, at: Date.now() }
}
