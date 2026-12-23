import { z } from 'zod'

const Texto = z.string().nullable().optional().transform((v) => v ?? null)

export const ESTADOS_RECLAMO = ['pendiente', 'en_proceso', 'respondido'] as const
export type EstadoReclamo = (typeof ESTADOS_RECLAMO)[number]

export const HojaSchema = z
  .object({
    id: z.number().int().positive(),
    numero_hoja: z.string(),
    proveedor_razon_social: Texto,
    proveedor_ruc: Texto,
    proveedor_direccion: Texto,
    proveedor_codigo_est: Texto,
    consumidor_nombre: z.string(),
    consumidor_domicilio: Texto,
    consumidor_tipo_doc: Texto,
    consumidor_num_doc: Texto,
    consumidor_telefono: Texto,
    consumidor_email: Texto,
    es_menor_edad: z.boolean().catch(false),
    apoderado_nombre: Texto,
    apoderado_documento: Texto,
    codigo_pedido_ref: Texto,
    tipo_bien: Texto,
    monto_reclamado: z.coerce.number().catch(0),
    descripcion_bien: Texto,
    tipo_reclamacion: z.string(),
    detalle_reclamacion: Texto,
    pedido_consumidor: Texto,
    tiene_evidencia: z.boolean().catch(false),
    estado: z.enum(ESTADOS_RECLAMO).catch('pendiente'),
    fecha_limite_respuesta: Texto,
    respuesta_proveedor: Texto,
    fecha_respuesta: Texto,
    respondido_por: Texto,
    created_at: z.string(),
  })
  .loose()
export type Hoja = z.infer<typeof HojaSchema>

export const ProveedorSchema = z
  .object({
    razon_social: z.string(),
    ruc: z.string().catch(''),
    direccion_fiscal: z.string(),
    codigo_establecimiento: z.string().catch('0001-VIRTUAL'),
    email_notif: z.string().catch(''),
  })
  .loose()
export type Proveedor = z.infer<typeof ProveedorSchema>

export const ReclamacionesAdminSchema = z.object({
  success: z.literal(true),
  proveedor: ProveedorSchema,
  reclamaciones: z.array(HojaSchema),
})

export const RespuestaGuardadaSchema = z.object({
  success: z.literal(true),
  hoja: z.object({ id: z.number() }).loose(),
  emailResult: z.object({ sent: z.boolean().optional(), mode: z.string().optional() }).loose().optional(),
})
export const ProveedorGuardadoSchema = z.object({ success: z.literal(true), proveedor: ProveedorSchema })

/** Respuesta formal: texto plano, mínimo razonable para una respuesta legal. */
export const RespuestaInput = z.object({
  id: z.coerce.number().int().positive(),
  respuesta: z
    .string()
    .transform((v) => v.replace(/<[^>]*>/g, '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim())
    .pipe(z.string().min(40, 'La respuesta formal debe explicar las acciones adoptadas (mínimo 40 caracteres).').max(4000, 'Máximo 4000 caracteres.')),
  confirmar: z.literal('si', { error: 'Confirma que la respuesta es definitiva y se enviará al consumidor.' }),
})

export const ProveedorInput = z.object({
  razon_social: z.string().trim().min(3, 'La razón social es obligatoria.').max(180),
  ruc: z.string().trim().regex(/^(\d{11})?$/, 'El RUC debe tener 11 dígitos.'),
  direccion_fiscal: z.string().trim().min(10, 'Indica el domicilio fiscal completo.').max(240),
  codigo_establecimiento: z.string().trim().max(40).default('0001-VIRTUAL'),
  email_notif: z.union([z.literal(''), z.email('Correo inválido.').max(150)]),
})
