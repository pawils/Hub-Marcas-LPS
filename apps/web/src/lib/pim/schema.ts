import { z } from 'zod'
import { ProductoInventarioSchema } from '@/lib/inventario/schema'

/**
 * Producto completo para el PIM (misma fuente que inventario: `/productos/admin`,
 * sin efectos secundarios), más los campos de ficha técnica.
 */
const Texto = z.string().nullable().optional().transform((v) => v ?? null)

export const ProductoPimSchema = ProductoInventarioSchema.extend({
  etiqueta_promo: Texto,
  sub_sublinea: Texto,
  tipo_producto: Texto,
  modelo: Texto,
  color: Texto,
  tamano_dimensiones: Texto,
  caracteristicas: Texto,
  descripcion: Texto,
  created_at: z.string().optional(),
})
export type ProductoPim = z.infer<typeof ProductoPimSchema>

export const ProductosPimResponseSchema = z.object({ success: z.literal(true), productos: z.array(ProductoPimSchema) })
export const ProductoGuardadoSchema = z.object({ success: z.literal(true), producto: z.object({ id: z.number().int() }).loose() })

/** Texto plano: quita etiquetas HTML y caracteres de control (la ficha nunca guarda HTML). */
export function textoPlano(v: string): string {
  return v
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
}

const opcional = (max: number) =>
  z
    .string()
    .max(max, `Máximo ${max} caracteres.`)
    .transform(textoPlano)
    .optional()
    .default('')

const montoOpcional = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? Number(v) : null))
  .pipe(z.number().min(0, 'El monto no puede ser negativo.').max(100_000, 'Monto fuera de rango.').nullable())

/**
 * Edición de la ficha. Deliberadamente NO incluye `stock_actual` (el stock solo
 * cambia por movimientos del kardex en Inventario) ni SKU/EAN (identificadores
 * con los que se vinculan los pedidos).
 */
export const FichaInput = z
  .object({
    nombre: z.string().transform(textoPlano).pipe(z.string().min(3, 'El nombre es muy corto.').max(120, 'Máximo 120 caracteres.')),
    descripcion: opcional(4000),
    precio: z.coerce.number('Precio inválido.').positive('El precio debe ser mayor a 0.').max(100_000),
    precio_oferta: montoOpcional,
    etiqueta_promo: opcional(40),
    costo_artesano: montoOpcional,
    linea: opcional(80),
    sublinea: opcional(80),
    coleccion: opcional(80),
    tipo_producto: opcional(60),
    modelo: opcional(80),
    color: opcional(60),
    tamano_dimensiones: opcional(120),
    caracteristicas: opcional(2000),
    stock_minimo: z.coerce.number().int().min(0).max(10_000).default(1),
    vender_sin_stock: z.preprocess((v) => v === 'on' || v === 'true', z.boolean()),
    fecha_entrega_estimada: z
      .string()
      .optional()
      .transform((v) => v || null)
      .pipe(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida.').nullable()),
    activo: z.preprocess((v) => v === 'on' || v === 'true', z.boolean()),
  })
  .superRefine((v, ctx) => {
    if (v.precio_oferta !== null && v.precio_oferta > 0 && v.precio_oferta >= v.precio) {
      ctx.addIssue({ code: 'custom', path: ['precio_oferta'], message: 'La oferta debe ser menor al precio regular.' })
    }
    if (v.vender_sin_stock && !v.fecha_entrega_estimada) {
      ctx.addIssue({ code: 'custom', path: ['fecha_entrega_estimada'], message: 'Indica la fecha estimada de entrega de la preventa.' })
    }
  })
export type FichaData = z.infer<typeof FichaInput>
