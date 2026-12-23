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
