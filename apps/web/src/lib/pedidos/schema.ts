import { z } from 'zod'

/**
 * Contrato de lectura de pedidos tal como los devuelve la API legacy
 * (`GET /api/negocios/:slug/pedidos`). PostgreSQL serializa NUMERIC como
 * texto ("128.00"), por eso los montos se aceptan como string o número y se
 * normalizan después a céntimos (ver `domain.ts`).
 */

export const ESTADOS_PEDIDO = [
  'cotizado',
  'reservado',
  'encargado_artesano',
  'en_produccion',
  'recibido_taller',
  'enviado',
  'entregado',
  'post_venta',
  'cancelado',
] as const
export type EstadoPedido = (typeof ESTADOS_PEDIDO)[number]

export const ESTADOS_PAGO = ['pendiente', 'parcial', 'completo'] as const
export type EstadoPago = (typeof ESTADOS_PAGO)[number]

export const VERIFICACIONES_VOUCHER = ['pendiente', 'verificado', 'monto_difiere', 'duplicado'] as const
export type VerificacionVoucher = (typeof VERIFICACIONES_VOUCHER)[number]

export const METODOS_PAGO = ['Yape / Plin', 'Transferencia', 'Efectivo', 'Tarjeta / pasarela'] as const

export const TIPOS_ENTREGA = ['recojo_local', 'provincia'] as const
export type TipoEntrega = (typeof TIPOS_ENTREGA)[number]

/** Monto: "128.00" | 128 | null → string normalizado o null. */
const Monto = z.union([z.string(), z.number()]).nullable().transform((v) => (v === null ? null : String(v)))
const Texto = z.string().nullable().optional().transform((v) => v ?? null)

/** Línea del JSON `items`. Los pedidos antiguos pueden traer campos vacíos. */
export const LineaLegacySchema = z
  .object({
    sku: z.string().optional().default(''),
    ean: z.string().optional().default(''),
    slug: z.string().optional().default(''),
    nombre: z.string().optional().default(''),
    imagen: z.string().optional().default(''),
    precio: z.coerce.number().optional().default(0),
    cantidad: z.coerce.number().int().positive().optional().default(1),
    modalidad: z.string().optional(),
    es_preventa: z.boolean().optional(),
    fecha_entrega_iso: z.string().optional(),
  })
  .loose()
export type LineaLegacy = z.infer<typeof LineaLegacySchema>

export const PedidoLegacySchema = z
  .object({
    id: z.number().int().positive(),
    codigo_pedido: z.string().nullable(),
    producto_slug: Texto,
    producto_nombre: Texto,
    cantidad: z.coerce.number().int().nonnegative(),
    items: z.array(LineaLegacySchema),
    producto_precio: Monto,
    monto_reserva: Monto,
    costo_envio: Monto,
    tipo_entrega: z.enum(TIPOS_ENTREGA).catch('provincia'),
    fecha_entrega: Texto,
    nombre: Texto,
    dni: Texto,
    whatsapp: Texto,
    sede_shalom: Texto,
    ciudad_destino: Texto,
    direccion_adicional: Texto,
    estado_pago: z.enum(ESTADOS_PAGO),
    monto_pagado: Monto,
    estado_pedido: z.enum(ESTADOS_PEDIDO),
    guia_envio: Texto,
    empresa_envio: Texto,
    artesano_nombre: Texto,
    /** Costo pagado al artesano por el pedido. El legacy guarda 0.00 por defecto: 0 = desconocido. */
    costo_artesano_total: Monto.optional(),
    fecha_despacho_courier: Texto,
    fecha_entrega_final: Texto,
    voucher_nro_operacion: Texto,
    voucher_monto_detectado: Monto,
    voucher_entidad_detectada: Texto,
    voucher_verificacion_ia: z.enum(VERIFICACIONES_VOUCHER).catch('pendiente'),
    tiene_comprobante: z.boolean(),
    pagos_adicionales_count: z.coerce.number().int().nonnegative(),
    origen: Texto,
    notas: Texto,
    created_at: z.string(),
    updated_at: z.string(),
  })
  .loose()
export type PedidoLegacy = z.infer<typeof PedidoLegacySchema>

export const PedidosResponseSchema = z.object({
  success: z.literal(true),
  pedidos: z.array(PedidoLegacySchema),
})

/** Solo los campos del producto que necesita el módulo de pedidos. */
export const ProductoRefSchema = z
  .object({
    id: z.number().int(),
    slug: z.string(),
    sku: z.string().nullable(),
    nombre: z.string(),
    imagenes: z.array(z.string()).nullable().catch(null),
    activo: z.boolean(),
  })
  .loose()
export type ProductoRef = z.infer<typeof ProductoRefSchema>

export const ProductosResponseSchema = z.object({
  success: z.literal(true),
  productos: z.array(ProductoRefSchema),
})

export const PagoAdicionalSchema = z
  .object({
    id: z.number().int(),
    numero_pago: z.coerce.number().int(),
    etiqueta: z.string(),
    monto: Monto,
    metodo_pago: Texto,
    nota: Texto,
    tiene_comprobante: z.boolean().optional().default(false),
    created_at: z.string(),
  })
  .loose()
export type PagoAdicional = z.infer<typeof PagoAdicionalSchema>

export const PagosResponseSchema = z.object({
  success: z.literal(true),
  pagos: z.array(PagoAdicionalSchema),
})

export const PedidoActualizadoSchema = z.object({ success: z.literal(true), pedido: z.object({ id: z.number() }).loose() })
