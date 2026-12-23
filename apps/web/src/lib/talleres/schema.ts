import { z } from 'zod'

const Texto = z.string().nullable().optional().transform((v) => v ?? null)
const Monto = z.union([z.string(), z.number()]).nullable().optional().transform((v) => (v === null || v === undefined || v === '' ? null : Number(v)))

export const ESTADOS_PAGO_INSCRIPCION = ['pendiente', 'parcial', 'completo'] as const
export type EstadoPagoInscripcion = (typeof ESTADOS_PAGO_INSCRIPCION)[number]
export const ORIGENES_MANUALES = ['whatsapp', 'instagram', 'tiktok', 'llamada', 'otro'] as const

export const TallerSchema = z
  .object({
    id: z.number().int().positive(),
    nombre: z.string(),
    fecha: z.string(),
    hora: Texto,
    ubicacion: Texto,
    precio: Monto,
    moneda: Texto,
    es_para_ninos: z.boolean().catch(false),
    activo: z.boolean().catch(true),
    inscritos: z.coerce.number().int().catch(0),
  })
  .loose()
export type Taller = z.infer<typeof TallerSchema>
export const TalleresResponseSchema = z.object({ success: z.literal(true), talleres: z.array(TallerSchema) })

export const InscripcionSchema = z
  .object({
    id: z.number().int().positive(),
    /** Campo aditivo del legacy; si falta, se empareja por nombre + fecha del taller. */
    taller_id: z.coerce.number().int().positive().optional().catch(undefined),
    nombre: z.string(),
    edad: z.coerce.number().int().nullable().catch(null),
    whatsapp: Texto,
    acompanantes: z.array(z.string()).nullable().catch([]),
    created_at: z.string(),
    estado_pago: z.enum(ESTADOS_PAGO_INSCRIPCION).catch('pendiente'),
    monto_pagado: Monto,
    origen: Texto,
    taller_nombre: z.string(),
    taller_fecha: z.string(),
    taller_precio: Monto,
  })
  .loose()
export type Inscripcion = z.infer<typeof InscripcionSchema>
export const InscripcionesResponseSchema = z.object({ success: z.literal(true), inscripciones: z.array(InscripcionSchema) })

export const OkSchema = z.object({ success: z.literal(true) }).loose()

const textoPlano = (max: number) =>
  z
    .string()
    .transform((v) => v.replace(/<[^>]*>/g, '').replace(/[\u0000-\u001F\u007F]/g, ' ').trim())
    .pipe(z.string().max(max, `Máximo ${max} caracteres.`))

export const TallerInput = z.object({
  nombre: textoPlano(150).pipe(z.string().min(3, 'El nombre es muy corto.')),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Indica la fecha del taller.'),
  hora: textoPlano(40),
  ubicacion: textoPlano(200),
  precio: z.coerce.number('Precio inválido.').min(0, 'El precio no puede ser negativo.').max(10_000),
  es_para_ninos: z.preprocess((v) => v === 'on' || v === 'true', z.boolean()),
  activo: z.preprocess((v) => v === 'on' || v === 'true', z.boolean()),
})
export type TallerData = z.infer<typeof TallerInput>

export const InscripcionManualInput = z.object({
  taller_id: z.coerce.number().int().positive('Selecciona un taller.'),
  nombre: textoPlano(100).pipe(z.string().min(2, 'Ingresa el nombre completo.')),
  edad: z.coerce.number('Edad inválida.').int().min(1, 'Edad inválida.').max(119, 'Edad inválida.'),
  whatsapp: z
    .string()
    .transform((v) => v.replace(/[^\d+]/g, ''))
    .pipe(z.string().min(6, 'WhatsApp inválido.').max(20)),
  origen: z.enum(ORIGENES_MANUALES).catch('otro'),
  acompanantes: z.array(textoPlano(100)).max(10).transform((xs) => xs.filter(Boolean)),
})
