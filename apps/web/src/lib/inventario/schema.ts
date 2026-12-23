import { z } from 'zod'

/**
 * Contratos de lectura de Inventario (API legacy). Solo se usan endpoints SIN
 * efectos secundarios: `/productos/admin` y `/inventario/producto/:id/ficha`.
 * `GET /inventario/resumen` NO se usa: además de leer, asigna SKU/EAN,
 * desactiva duplicados y cambia políticas de preventa.
 */

const Monto = z.union([z.string(), z.number()]).nullable().optional().transform((v) => (v === null || v === undefined ? null : String(v)))
const Texto = z.string().nullable().optional().transform((v) => v ?? null)

export const POLITICAS = ['compra_directa', 'agotado', 'preventa'] as const

export const ProductoInventarioSchema = z
  .object({
    id: z.number().int().positive(),
    slug: z.string(),
    nombre: z.string(),
    sku: Texto,
    ean: Texto,
    precio: Monto,
    precio_oferta: Monto,
    costo_artesano: Monto,
    stock_actual: z.coerce.number().int().catch(0),
    stock_minimo: z.coerce.number().int().nullable().catch(null),
    politica_sin_stock: z.enum(POLITICAS).nullable().catch(null),
    vender_sin_stock: z.boolean().nullable().catch(false),
    fecha_entrega_estimada: Texto,
    linea: Texto,
    sublinea: Texto,
    coleccion: Texto,
    ubicacion_almacen: Texto,
    unidad_medida: Texto,
    ultimo_conteo_at: Texto,
    imagenes: z.array(z.string()).nullable().catch(null),
    activo: z.boolean(),
  })
  .loose()
export type ProductoInventario = z.infer<typeof ProductoInventarioSchema>

export const ProductosInventarioResponseSchema = z.object({
  success: z.literal(true),
  productos: z.array(ProductoInventarioSchema),
})

export const TIPOS_MOVIMIENTO = [
  'matricula_inicial',
  'entrada_mercaderia',
  'recepcion_artesano',
  'conteo_fisico',
  'ajuste_merma',
  'salida_venta',
] as const

export const MovimientoSchema = z
  .object({
    id: z.number().int(),
    tipo_movimiento: z.string(),
    cantidad_anterior: z.coerce.number().int().nullable().catch(null),
    delta: z.coerce.number().int(),
    cantidad_nueva: z.coerce.number().int().nullable().catch(null),
    costo_unitario: Monto,
    ubicacion: Texto,
    motivo_referencia: Texto,
    usuario: Texto,
    created_at: z.string(),
  })
  .loose()
export type Movimiento = z.infer<typeof MovimientoSchema>

export const FichaResponseSchema = z.object({
  success: z.literal(true),
  producto: ProductoInventarioSchema,
  kardex: z.array(MovimientoSchema),
})

export const MovimientoResponseSchema = z.object({ success: z.literal(true) }).loose()
