import { dateOnly, normalizar, toCents } from '@/lib/pedidos/domain'
import type { Tone } from '@/lib/pedidos/labels'
import type { EstadoPagoInscripcion, Inscripcion, Taller } from './schema'

export const PAGO_INFO: Record<EstadoPagoInscripcion, { label: string; tone: Tone }> = {
  pendiente: { label: 'Pendiente', tone: 'warning' },
  parcial: { label: 'Adelanto', tone: 'info' },
  completo: { label: 'Pagado', tone: 'success' },
}

export const ORIGEN_LABEL: Record<string, string> = {
  formulario: 'Formulario web',
  whatsapp: 'WhatsApp',
  instagram: 'Instagram',
  tiktok: 'TikTok',
  llamada: 'Llamada',
  otro: 'Otro',
}

/**
 * Estado de pago derivado del monto (una sola fuente de verdad):
 * 0 → pendiente; menos que el precio → adelanto; precio o más → pagado.
 */
export function estadoPorMonto(pagadoCents: number, precioCents: number): EstadoPagoInscripcion {
  if (pagadoCents <= 0) return precioCents === 0 ? 'completo' : 'pendiente'
  return pagadoCents >= precioCents ? 'completo' : 'parcial'
}

export interface InscripcionView {
  id: number
  tallerId: number | null
  nombre: string
  edad: number | null
  whatsapp: string | null
  acompanantes: string[]
  origen: string
  inscritoEn: string
  taller: { nombre: string; fechaYmd: string }
  precioCents: number
  pagadoCents: number
  saldoCents: number
  estado: EstadoPagoInscripcion
  /** El estado guardado no cuadra con el monto (dato legacy inconsistente). */
  inconsistente: boolean
}

/** Resuelve el taller de cada inscripción (id directo o nombre + fecha). */
export function tallerIdResolver(talleres: readonly Taller[]) {
  const porClave = new Map(talleres.map((t) => [`${t.nombre}|${dateOnly(t.fecha)}`, t.id]))
  return (i: Inscripcion): number | null => i.taller_id ?? porClave.get(`${i.taller_nombre}|${dateOnly(i.taller_fecha)}`) ?? null
}

export function toInscripcionView(i: Inscripcion, tallerId: number | null): InscripcionView {
  const precioCents = toCents(i.taller_precio)
  const pagadoCents = toCents(i.monto_pagado)
  const estado = estadoPorMonto(pagadoCents, precioCents)
  return {
    id: i.id,
    tallerId,
    nombre: i.nombre,
    edad: i.edad,
    whatsapp: i.whatsapp,
    acompanantes: i.acompanantes ?? [],
    origen: i.origen ?? 'otro',
    inscritoEn: i.created_at,
    taller: { nombre: i.taller_nombre, fechaYmd: dateOnly(i.taller_fecha) ?? '' },
    precioCents,
    pagadoCents,
    saldoCents: Math.max(0, precioCents - pagadoCents),
    estado,
    inconsistente: estado !== i.estado_pago,
  }
}

export interface TallerView {
  id: number
  nombre: string
  fechaYmd: string
  hora: string | null
  ubicacion: string | null
  precioCents: number
  paraNinos: boolean
  activo: boolean
  inscritos: number
  /** Personas totales (inscritos + acompañantes). */
  asistentes: number
  cobradoCents: number
  porCobrarCents: number
  pasado: boolean
}

export function toTallerView(t: Taller, inscripciones: readonly InscripcionView[], hoyYmd: string): TallerView {
  const suyas = inscripciones.filter((i) => i.tallerId === t.id)
  const fechaYmd = dateOnly(t.fecha) ?? ''
  return {
    id: t.id,
    nombre: t.nombre,
    fechaYmd,
    hora: t.hora,
    ubicacion: t.ubicacion,
    precioCents: toCents(t.precio),
    paraNinos: t.es_para_ninos,
    activo: t.activo,
    inscritos: t.inscritos,
    asistentes: suyas.reduce((n, i) => n + 1 + i.acompanantes.length, 0),
    cobradoCents: suyas.reduce((n, i) => n + i.pagadoCents, 0),
    porCobrarCents: suyas.reduce((n, i) => n + i.saldoCents, 0),
    pasado: fechaYmd < hoyYmd,
  }
}

/** Próximos primero (el más cercano arriba), luego los pasados (el más reciente arriba). */
export function ordenarTalleres(ts: readonly TallerView[]): TallerView[] {
  const proximos = ts.filter((t) => !t.pasado).sort((a, b) => a.fechaYmd.localeCompare(b.fechaYmd))
  const pasados = ts.filter((t) => t.pasado).sort((a, b) => b.fechaYmd.localeCompare(a.fechaYmd))
  return [...proximos, ...pasados]
}

export interface FiltrosInscripciones {
  q: string
  taller?: number
  pago?: EstadoPagoInscripcion
}

export function filtrarInscripciones(items: readonly InscripcionView[], f: FiltrosInscripciones): InscripcionView[] {
  const term = normalizar(f.q)
  return items
    .filter(
      (i) =>
        (!f.taller || i.tallerId === f.taller) &&
        (!f.pago || i.estado === f.pago) &&
        (!term || [i.nombre, i.whatsapp ?? '', i.taller.nombre, ...i.acompanantes].some((c) => normalizar(c).includes(term))),
    )
    .sort((a, b) => b.inscritoEn.localeCompare(a.inscritoEn))
}

export function resumirInscripciones(items: readonly InscripcionView[]) {
  return {
    total: items.length,
    asistentes: items.reduce((n, i) => n + 1 + i.acompanantes.length, 0),
    cobradoCents: items.reduce((n, i) => n + i.pagadoCents, 0),
    porCobrarCents: items.reduce((n, i) => n + i.saldoCents, 0),
    pendientes: items.filter((i) => i.estado !== 'completo').length,
  }
}

/** Enlace público de inscripción preseleccionando el taller. */
export function enlaceInscripcion(base: string, tallerId: number): string {
  return `${base.replace(/\/$/, '')}/inscripcion?taller=${tallerId}`
}

/** wa.me requiere solo dígitos con código de país (Perú: 51 si son 9 dígitos). */
export function enlaceWhatsapp(numero: string | null): string | null {
  const d = (numero ?? '').replace(/\D/g, '')
  if (d.length < 9) return null
  return `https://wa.me/${d.length === 9 ? `51${d}` : d}`
}
