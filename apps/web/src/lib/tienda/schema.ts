import { z } from 'zod'

const Texto = z.string().nullable().optional().transform((v) => v ?? null)
const Monto = z.union([z.string(), z.number()]).nullable().optional().transform((v) => (v === null || v === undefined ? null : String(v)))

/** Producto del endpoint público `GET /productos` (solo campos que la tienda usa). */
export const ProductoPublicoSchema = z
  .object({
    id: z.number().int().positive(),
    slug: z.string().min(1),
    nombre: z.string(),
    precio: Monto,
    precio_oferta: Monto,
    etiqueta_promo: Texto,
    sku: Texto,
    stock_actual: z.coerce.number().int().catch(0),
    politica_sin_stock: Texto,
    vender_sin_stock: z.boolean().nullable().optional().transform((v) => v === true),
    /** Aditivo del legacy: el servidor acepta reservar esta pieza con S/ 30. */
    es_preventa: z.boolean().optional(),
    fecha_entrega_estimada: Texto,
    linea: Texto,
    sublinea: Texto,
    coleccion: Texto,
    color: Texto,
    tamano_dimensiones: Texto,
    caracteristicas: Texto,
    descripcion: Texto,
    imagenes: z.array(z.string()).nullable().catch([]),
    created_at: z.string().catch(''),
  })
  .loose()
export type ProductoPublico = z.infer<typeof ProductoPublicoSchema>

/** Lista pública tolerante: un producto mal formado se descarta, no tumba la tienda. */
export const ProductosPublicosSchema = z.object({
  success: z.literal(true),
  productos: z.array(z.unknown()).transform((xs) =>
    xs.flatMap((x) => {
      const r = ProductoPublicoSchema.safeParse(x)
      return r.success ? [r.data] : []
    }),
  ),
})

export const PausadosSchema = z.object({ success: z.literal(true), slugs: z.array(z.string()) })

/** Ítem del carrito en `localStorage` (formato compartido con el checkout legacy). */
export const ItemCarritoSchema = z.object({
  slug: z.string().min(1).max(120),
  sku: z.string().max(40).catch(''),
  nombre: z.string().max(200),
  precio: z.number().nonnegative(),
  reserva: z.number().nonnegative(),
  modalidad: z.enum(['reserva', 'compra_directa']),
  cantidad: z.number().int().min(1).max(50),
  imagen: z.string().max(500).catch(''),
  descripcion: z.string().max(2000).optional(),
})
export type ItemCarrito = z.infer<typeof ItemCarritoSchema>

/** `GET /checkout/config` (público). */
export const CheckoutConfigSchema = z.object({
  success: z.literal(true),
  mp_habilitado: z.boolean().catch(false),
})

/** Datos del cliente guardados en el navegador (misma clave y forma que el legacy). */
export const CLIENTE_KEY = 'artesanitas_customer_v1'
export const ClienteGuardadoSchema = z
  .object({
    nombre: z.string().max(120).catch(''),
    dni: z.string().max(8).catch(''),
    whatsapp: z.string().max(15).catch(''),
    tipo_entrega: z.enum(['local', 'provincia']).catch('local'),
    sede_shalom: z.string().max(160).catch(''),
    direccion_adicional: z.string().max(200).catch(''),
  })
  .partial()

/** Respuesta de `POST /pedidos` (solo lo que muestra la confirmación). */
export const PedidoCreadoSchema = z.object({
  success: z.literal(true),
  pedido: z
    .object({
      codigo_pedido: z.string().min(1),
      precio_total: z.coerce.number(),
      monto_pagado: z.coerce.number(),
      estado_pago: z.string().catch(''),
      tipo_entrega: z.string().catch(''),
      fecha_entrega: z.string().nullable().catch(null),
    })
    .loose(),
})

export const MpPreferenciaSchema = z.object({ success: z.literal(true), init_point: z.url(), codigo_pedido: z.string() })

/** `GET /pedidos/seguimiento?codigo=` tras volver de Mercado Pago. */
export const SeguimientoSchema = z.object({
  success: z.literal(true),
  pedidos: z.array(
    z
      .object({
        codigo_pedido: z.string(),
        producto_precio: z.coerce.number(),
        monto_pagado: z.coerce.number(),
        estado_pago: z.string().catch(''),
        tipo_entrega: z.string().catch(''),
        fecha_entrega: z.string().nullable().catch(null),
        items: z.array(z.object({ slug: z.string(), nombre: z.string().catch(''), precio: z.coerce.number().catch(0), cantidad: z.coerce.number().int().positive().catch(1) }).loose()).catch([]),
      })
      .loose(),
  ),
})

export const ErrorLegacySchema = z.object({ message: z.string().max(400) }).loose()
