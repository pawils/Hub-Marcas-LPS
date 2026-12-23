'use server'

import { refresh, updateTag } from 'next/cache'
import { redirect, unstable_rethrow } from 'next/navigation'
import { z } from 'zod'
import { requireAuth } from '@/lib/auth/dal'
import { LegacyApiError } from '@/lib/legacy/client'
import { erpFetch } from '@/lib/legacy/erp'
import { TAG_TALLERES } from '@/lib/tienda/api'
import { cargarTalleres } from './api'
import { estadoPorMonto } from './domain'
import { InscripcionManualInput, OkSchema, TallerInput, type TallerData } from './schema'

export interface TallerState {
  ok?: boolean
  message?: string
  errors?: Partial<Record<keyof TallerData, string>>
  at?: number
}

function fallo(err: unknown, fallback: string): TallerState {
  unstable_rethrow(err)
  if (err instanceof LegacyApiError && err.status < 500) return { ok: false, message: err.message, at: Date.now() }
  console.error('[talleres] escritura fallida', err instanceof Error ? err.message : err)
  return { ok: false, message: fallback, at: Date.now() }
}

const Id = z.coerce.number().int().positive()

function leerTaller(formData: FormData) {
  return TallerInput.safeParse(Object.fromEntries([...formData.entries()].filter(([, v]) => typeof v === 'string')))
}

function errores(error: z.ZodError): TallerState {
  const errors: TallerState['errors'] = {}
  for (const issue of error.issues) {
    const k = issue.path[0] as keyof TallerData | undefined
    if (k && !errors[k]) errors[k] = issue.message
  }
  return { ok: false, message: 'Revisa los campos marcados.', errors, at: Date.now() }
}

const cuerpoTaller = (d: TallerData) => ({
  nombre: d.nombre,
  fecha: d.fecha,
  hora: d.hora || null,
  ubicacion: d.ubicacion || null,
  precio: d.precio,
  moneda: 'PEN',
  es_para_ninos: d.es_para_ninos,
})

export async function crearTaller(_prev: TallerState, formData: FormData): Promise<TallerState> {
  const auth = await requireAuth()
  const input = leerTaller(formData)
  if (!input.success) return errores(input.error)
  let id: number
  try {
    const r = await erpFetch(auth, 'talleres', { method: 'POST', json: cuerpoTaller(input.data), schema: OkSchema.extend({ taller: z.object({ id: z.number() }).loose() }) })
    id = r.taller.id
    if (!input.data.activo) await erpFetch(auth, `talleres/${id}`, { method: 'PATCH', json: { activo: false }, schema: OkSchema })
  } catch (err) {
    return fallo(err, 'No se pudo crear el taller.')
  }
  updateTag(TAG_TALLERES)
  redirect(`/admin/talleres/${id}?creado=1`)
}

export async function guardarTaller(_prev: TallerState, formData: FormData): Promise<TallerState> {
  const auth = await requireAuth()
  const id = Id.safeParse(formData.get('id'))
  if (!id.success) return { ok: false, message: 'Taller inválido.', at: Date.now() }
  const input = leerTaller(formData)
  if (!input.success) return errores(input.error)
  try {
    await erpFetch(auth, `talleres/${id.data}`, { method: 'PATCH', json: { ...cuerpoTaller(input.data), activo: input.data.activo }, schema: OkSchema })
  } catch (err) {
    return fallo(err, 'No se pudo guardar el taller.')
  }
  updateTag(TAG_TALLERES)
  refresh()
  return { ok: true, message: 'Taller guardado.', at: Date.now() }
}

/**
 * Registra el pago acumulado de una inscripción. El estado se DERIVA del monto
 * frente al precio del taller (no se elige a mano), y el monto no puede superar
 * el precio ni ser negativo.
 */
export async function registrarPagoInscripcion(_prev: TallerState, formData: FormData): Promise<TallerState> {
  const auth = await requireAuth()
  const input = z
    .object({ id: Id, monto: z.coerce.number('Monto inválido.').min(0, 'El monto no puede ser negativo.').max(10_000) })
    .safeParse({ id: formData.get('id'), monto: formData.get('monto') })
  if (!input.success) return { ok: false, message: input.error.issues[0]?.message, at: Date.now() }
  try {
    const { inscripciones } = await cargarTalleres(auth)
    const ins = inscripciones.find((i) => i.id === input.data.id)
    if (!ins) return { ok: false, message: 'Inscripción no encontrada.', at: Date.now() }
    const montoCents = Math.round(input.data.monto * 100)
    if (montoCents > ins.precioCents) return { ok: false, message: `El monto supera el precio del taller (S/ ${(ins.precioCents / 100).toFixed(2)}).`, at: Date.now() }
    await erpFetch(auth, `inscripciones/${ins.id}`, {
      method: 'PATCH',
      json: { monto_pagado: (montoCents / 100).toFixed(2), estado_pago: estadoPorMonto(montoCents, ins.precioCents) },
      schema: OkSchema,
    })
  } catch (err) {
    return fallo(err, 'No se pudo registrar el pago.')
  }
  refresh()
  return { ok: true, message: 'Pago actualizado.', at: Date.now() }
}

export async function inscribirManual(_prev: TallerState, formData: FormData): Promise<TallerState> {
  const auth = await requireAuth()
  const input = InscripcionManualInput.safeParse({
    taller_id: formData.get('taller_id'),
    nombre: formData.get('nombre') ?? '',
    edad: formData.get('edad'),
    whatsapp: formData.get('whatsapp') ?? '',
    origen: formData.get('origen'),
    acompanantes: formData.getAll('acompanantes').map(String),
  })
  if (!input.success) return { ok: false, message: input.error.issues[0]?.message, at: Date.now() }
  try {
    await erpFetch(auth, 'inscripciones/manual', { method: 'POST', json: input.data, schema: OkSchema })
  } catch (err) {
    return fallo(err, 'No se pudo registrar la inscripción.')
  }
  refresh()
  return { ok: true, message: `${input.data.nombre} inscrito(a).`, at: Date.now() }
}

/** Elimina un registro duplicado o de prueba. Requiere confirmación explícita. */
export async function eliminarInscripcion(_prev: TallerState, formData: FormData): Promise<TallerState> {
  const auth = await requireAuth()
  const id = Id.safeParse(formData.get('id'))
  if (!id.success) return { ok: false, message: 'Inscripción inválida.', at: Date.now() }
  if (formData.get('confirmar') !== 'si') return { ok: false, message: 'Confirma la eliminación.', at: Date.now() }
  try {
    await erpFetch(auth, `inscripciones/${id.data}`, { method: 'DELETE', schema: OkSchema })
  } catch (err) {
    return fallo(err, 'No se pudo eliminar la inscripción.')
  }
  refresh()
  return { ok: true, message: 'Inscripción eliminada.', at: Date.now() }
}
