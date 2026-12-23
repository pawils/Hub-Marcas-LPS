import { z } from 'zod'
import { HojaSchema, ProveedorSchema } from '@/lib/reclamaciones/schema'
import { VOUCHER_MAX_BYTES, VOUCHER_TIPOS } from './checkout'

/**
 * Hoja de Reclamación virtual (Anexo I, D.S. 011-2011-PCM / 101-2022-PCM).
 * Mismas reglas que `POST /reclamaciones` del legacy, para avisar antes de enviar.
 */
export const TIPOS_DOC = ['DNI', 'CE', 'PASAPORTE', 'RUC'] as const
export type TipoDoc = (typeof TIPOS_DOC)[number]

const texto = (min: number, max: number, msg: string) => z.string().trim().min(min, msg).max(max, `Máximo ${max} caracteres.`)

export const HojaInputSchema = z
  .object({
    consumidor_nombre: texto(3, 160, 'Ingresa tus nombres y apellidos completos.'),
    consumidor_tipo_doc: z.enum(TIPOS_DOC, { error: 'Elige el tipo de documento.' }),
    consumidor_num_doc: z.string().trim().toUpperCase(),
    consumidor_telefono: z.string().trim().regex(/^[\d+\s()-]{6,25}$/, 'Ingresa un teléfono o celular válido.'),
    consumidor_email: z.string().trim().toLowerCase().max(160).regex(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, 'Ingresa un correo válido: ahí te llega la constancia.'),
    consumidor_domicilio: texto(5, 240, 'Ingresa tu domicilio (dirección, distrito, provincia).'),
    codigo_pedido_ref: z.string().trim().toUpperCase().max(40).default(''),
    es_menor_edad: z.boolean(),
    apoderado_nombre: z.string().trim().max(160).default(''),
    apoderado_documento: z.string().trim().max(40).default(''),
    tipo_bien: z.enum(['producto', 'servicio'], { error: 'Indica si es un producto o un servicio.' }),
    monto_reclamado: z
      .string()
      .trim()
      .refine((v) => v === '' || (/^\d{1,6}(\.\d{1,2})?$/.test(v) && Number(v) <= 999999), 'Ingresa un monto válido (ej. 49.90).'),
    descripcion_bien: texto(3, 1500, 'Describe el producto o servicio.'),
    tipo_reclamacion: z.enum(['reclamo', 'queja'], { error: 'Indica si es un reclamo o una queja.' }),
    detalle_reclamacion: texto(10, 4000, 'Cuenta qué pasó (mínimo 10 caracteres).'),
    pedido_consumidor: texto(5, 2500, 'Indica qué solución esperas.'),
    acepta_declaracion: z.literal(true, { error: 'Confirma que los datos son verdaderos.' }),
  })
  .superRefine((d, ctx) => {
    for (const [campo, message] of Object.entries(erroresCruzados(d))) ctx.addIssue({ code: 'custom', path: [campo], message })
  })
export type HojaInput = z.infer<typeof HojaInputSchema>

const MSG_DOC: Record<TipoDoc, string> = { DNI: 'El DNI tiene 8 dígitos.', RUC: 'El RUC tiene 11 dígitos.', CE: 'Ingresa un carné de extranjería válido.', PASAPORTE: 'Ingresa un pasaporte válido.' }

/** Reglas que dependen de otro campo (documento según tipo; apoderado si es menor). */
function erroresCruzados(d: { consumidor_tipo_doc?: unknown; consumidor_num_doc?: unknown; es_menor_edad?: unknown; apoderado_nombre?: unknown }) {
  const out: Partial<Record<'consumidor_num_doc' | 'apoderado_nombre', string>> = {}
  const tipo = (TIPOS_DOC as readonly unknown[]).includes(d.consumidor_tipo_doc) ? (d.consumidor_tipo_doc as TipoDoc) : null
  const n = String(d.consumidor_num_doc ?? '').trim().toUpperCase()
  if (tipo) {
    const ok = tipo === 'DNI' ? /^\d{8}$/.test(n) : tipo === 'RUC' ? /^\d{11}$/.test(n) : /^[A-Z0-9-]{5,20}$/.test(n)
    if (!ok) out.consumidor_num_doc = MSG_DOC[tipo]
  }
  if (d.es_menor_edad === true && String(d.apoderado_nombre ?? '').trim().length < 3) out.apoderado_nombre = 'Escribe el nombre del padre, madre o representante.'
  return out
}
export type CampoHoja = keyof HojaInput

/** Primer error por campo, para mostrarlo junto a cada control. */
export function erroresHoja(raw: unknown): { ok: true; datos: HojaInput } | { ok: false; errores: Partial<Record<CampoHoja, string>> } {
  const r = HojaInputSchema.safeParse(raw)
  if (r.success) return { ok: true, datos: r.data }
  // Zod omite superRefine si fallan otros campos: se suman aquí para mostrar todo de una vez.
  const errores: Partial<Record<CampoHoja, string>> = typeof raw === 'object' && raw ? erroresCruzados(raw) : {}
  for (const i of r.error.issues) {
    const k = i.path[0] as CampoHoja | undefined
    if (k && !errores[k]) errores[k] = i.message
  }
  return { ok: false, errores }
}

export function validarEvidencia(f: { type: string; size: number } | null | undefined): string | null {
  if (!f || f.size === 0) return null
  if (!(VOUCHER_TIPOS as readonly string[]).includes(f.type.toLowerCase())) return 'La evidencia debe ser una imagen JPG, PNG, WEBP o HEIC.'
  if (f.size > VOUCHER_MAX_BYTES) return 'La imagen pesa más de 5 MB.'
  return null
}

/** Cuerpo multipart idéntico al del formulario legacy. */
export function formDataHoja(d: HojaInput, evidencia: File | null): FormData {
  const fd = new FormData()
  for (const [k, v] of Object.entries(d)) {
    if (k === 'es_menor_edad' || k === 'acepta_declaracion') fd.append(k, v ? 'true' : 'false')
    else if ((k === 'apoderado_nombre' || k === 'apoderado_documento') && !d.es_menor_edad) fd.append(k, '')
    else fd.append(k, String(v))
  }
  if (!d.monto_reclamado) fd.set('monto_reclamado', '0')
  if (evidencia && evidencia.size > 0) fd.append('evidencia', evidencia)
  return fd
}

/** "1-2026", "000000001-2026" o "1" → formato del servidor; null si no es válido. */
export function normalizarNumeroHoja(raw: string): string | null {
  const v = raw.trim().replace(/\s+/g, '')
  const full = /^0*(\d{1,9})-(\d{4})$/.exec(v)
  if (full) return `${full[1].padStart(9, '0')}-${full[2]}`
  const solo = /^0*(\d{1,9})$/.exec(v)
  return solo ? solo[1] : null
}

export const HojaPublicaSchema = HojaSchema.extend({ acepta_declaracion: z.boolean().catch(true) })
export type HojaPublica = z.infer<typeof HojaPublicaSchema>
export const HojaRespuestaSchema = z.object({ success: z.literal(true), hoja: HojaPublicaSchema })
export const ProveedorPublicoSchema = z.object({ success: z.literal(true), proveedor: ProveedorSchema })
