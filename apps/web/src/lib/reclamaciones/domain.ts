import { formatYmd, limaYmd, normalizar } from '@/lib/pedidos/domain'
import type { Tone } from '@/lib/pedidos/labels'
import { diasHabilesRestantes, fechaLimite, parseFechaLegacy } from './plazos'
import type { EstadoReclamo, Hoja } from './schema'

export type Plazo = 'respondido' | 'vencido' | 'vence_hoy' | 'urgente' | 'en_plazo'

export const PLAZO_INFO: Record<Plazo, { label: string; tone: Tone }> = {
  vencido: { label: 'Fuera de plazo', tone: 'error' },
  vence_hoy: { label: 'Vence hoy', tone: 'error' },
  urgente: { label: 'Por vencer', tone: 'warning' },
  en_plazo: { label: 'En plazo', tone: 'info' },
  respondido: { label: 'Respondido', tone: 'success' },
}

export const ESTADO_RECLAMO_INFO: Record<EstadoReclamo, { label: string; tone: Tone }> = {
  pendiente: { label: 'Pendiente', tone: 'warning' },
  en_proceso: { label: 'En proceso', tone: 'info' },
  respondido: { label: 'Respondido', tone: 'success' },
}

export interface ReclamoView {
  hoja: Hoja
  presentadoYmd: string
  limiteYmd: string
  /** Días hábiles restantes (negativo = atraso). */
  dias: number
  plazo: Plazo
  /** Respondido dentro del plazo legal (null si aún no responde). */
  aTiempo: boolean | null
  respondidoYmd: string | null
}

/**
 * Plazo efectivo: el calculado desde la presentación y el registrado por el
 * legacy; ante discrepancia se usa el MÁS TEMPRANO (nunca nos pasamos del plazo).
 */
export function toReclamoView(hoja: Hoja, hoyYmd: string): ReclamoView {
  const presentadoYmd = limaYmd(hoja.created_at)
  const calculado = fechaLimite(presentadoYmd)
  const registrado = parseFechaLegacy(hoja.fecha_limite_respuesta, presentadoYmd)
  const limiteYmd = registrado && registrado < calculado ? registrado : calculado
  const respondidoYmd = hoja.fecha_respuesta ? limaYmd(hoja.fecha_respuesta) : null
  const dias = diasHabilesRestantes(limiteYmd, hoyYmd)
  const plazo: Plazo =
    hoja.estado === 'respondido' ? 'respondido' : dias < 0 ? 'vencido' : dias === 0 ? 'vence_hoy' : dias <= 5 ? 'urgente' : 'en_plazo'
  return {
    hoja,
    presentadoYmd,
    limiteYmd,
    dias,
    plazo,
    aTiempo: hoja.estado === 'respondido' && respondidoYmd ? respondidoYmd <= limiteYmd : null,
    respondidoYmd,
  }
}

const PRIORIDAD: Record<Plazo, number> = { vencido: 0, vence_hoy: 1, urgente: 2, en_plazo: 3, respondido: 4 }

export interface FiltrosReclamos {
  q: string
  vista: 'abiertos' | 'respondidos' | 'todos'
  tipo?: 'reclamo' | 'queja'
}

/** Abiertos primero y por urgencia (menos días restantes arriba). */
export function filtrarReclamos(items: readonly ReclamoView[], f: FiltrosReclamos): ReclamoView[] {
  const term = normalizar(f.q)
  return items
    .filter((r) => {
      const abierto = r.hoja.estado !== 'respondido'
      if (f.vista === 'abiertos' && !abierto) return false
      if (f.vista === 'respondidos' && abierto) return false
      if (f.tipo && r.hoja.tipo_reclamacion !== f.tipo) return false
      if (!term) return true
      const h = r.hoja
      return [h.numero_hoja, h.consumidor_nombre, h.consumidor_num_doc ?? '', h.codigo_pedido_ref ?? '', h.descripcion_bien ?? ''].some((c) => normalizar(c).includes(term))
    })
    .sort((a, b) => PRIORIDAD[a.plazo] - PRIORIDAD[b.plazo] || a.dias - b.dias || b.presentadoYmd.localeCompare(a.presentadoYmd))
}

export function resumirReclamos(items: readonly ReclamoView[]) {
  const respondidos = items.filter((r) => r.plazo === 'respondido')
  return {
    total: items.length,
    abiertos: items.length - respondidos.length,
    vencidos: items.filter((r) => r.plazo === 'vencido').length,
    urgentes: items.filter((r) => r.plazo === 'vence_hoy' || r.plazo === 'urgente').length,
    respondidos: respondidos.length,
    /** % de respuestas dentro del plazo legal. null si aún no hay respuestas. */
    cumplimientoPct: respondidos.length ? Math.round((respondidos.filter((r) => r.aTiempo).length / respondidos.length) * 100) : null,
  }
}

/** Texto del plazo para listas y fichas. */
export function plazoTexto(r: ReclamoView): string {
  if (r.plazo === 'respondido') return r.aTiempo ? `Respondido ${formatYmd(r.respondidoYmd)} · a tiempo` : `Respondido ${formatYmd(r.respondidoYmd)} · fuera de plazo`
  if (r.dias < 0) return `Venció el ${formatYmd(r.limiteYmd)} · ${-r.dias} día${r.dias === -1 ? '' : 's'} hábil${r.dias === -1 ? '' : 'es'} de atraso`
  if (r.dias === 0) return `Vence hoy (${formatYmd(r.limiteYmd)})`
  return `Vence el ${formatYmd(r.limiteYmd)} · ${r.dias} día${r.dias === 1 ? '' : 's'} hábil${r.dias === 1 ? '' : 'es'}`
}
