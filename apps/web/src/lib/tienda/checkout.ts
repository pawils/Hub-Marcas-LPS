import { z } from 'zod'
import { maxCantidad, reservaCents, type ProductoTienda } from './domain'
import type { ItemCarrito } from './schema'

/**
 * Checkout de la tienda (lógica pura, compartida por servidor y cliente).
 *
 * Un checkout = UN pedido en el legacy (`POST /pedidos`), aunque mezcle piezas en stock
 * y en preventa: el servidor calcula el adelanto por ítem. El pago por defecto es el
 * 100 %; reservar con S/ 30 por pieza en preventa es opcional.
 */

export type ProductoCheckout = Pick<ProductoTienda, 'slug' | 'sku' | 'nombre' | 'precioCents' | 'preventa' | 'aPedido' | 'agotado' | 'stock' | 'fechaEntrega'> & {
  imagen: string
}

export const aProductoCheckout = (p: ProductoTienda): ProductoCheckout => ({
  slug: p.slug,
  sku: p.sku,
  nombre: p.nombre,
  precioCents: p.precioCents,
  preventa: p.preventa,
  aPedido: p.aPedido,
  agotado: p.agotado,
  stock: p.stock,
  fechaEntrega: p.fechaEntrega,
  imagen: p.imagenes[0] ?? '',
})

export interface Linea {
  producto: ProductoCheckout
  cantidad: number
}

export type Aviso =
  | { tipo: 'no-disponible' | 'agotado'; nombre: string }
  | { tipo: 'cantidad'; nombre: string; maximo: number }
  | { tipo: 'precio'; nombre: string; antesCents: number; ahoraCents: number }

const cents = (soles: number) => Math.round(soles * 100)

/**
 * Contrasta el carrito guardado en el navegador con el catálogo vigente: precio y
 * modalidad salen SIEMPRE del catálogo (el servidor también los recalcula), se quitan
 * piezas que ya no se venden y se ajustan cantidades al stock.
 */
export function normalizarCarrito(items: readonly ItemCarrito[], catalogo: ReadonlyMap<string, ProductoCheckout>) {
  const lineas: Linea[] = []
  const avisos: Aviso[] = []
  const vistos = new Map<string, Linea>()
  for (const item of items) {
    const p = catalogo.get(item.slug.toLowerCase())
    if (!p) {
      avisos.push({ tipo: 'no-disponible', nombre: item.nombre })
      continue
    }
    if (p.agotado) {
      avisos.push({ tipo: 'agotado', nombre: p.nombre })
      continue
    }
    const previa = vistos.get(p.slug)
    if (previa) {
      previa.cantidad += item.cantidad
      continue
    }
    if (cents(item.precio) !== p.precioCents) avisos.push({ tipo: 'precio', nombre: p.nombre, antesCents: cents(item.precio), ahoraCents: p.precioCents })
    const linea = { producto: p, cantidad: item.cantidad }
    vistos.set(p.slug, linea)
    lineas.push(linea)
  }
  for (const l of lineas) {
    const max = maxCantidad(l.producto)
    if (l.cantidad > max) {
      avisos.push({ tipo: 'cantidad', nombre: l.producto.nombre, maximo: max })
      l.cantidad = max
    }
  }
  const carrito: ItemCarrito[] = lineas.map(({ producto: p, cantidad }) => ({
    slug: p.slug,
    sku: p.sku ?? '',
    nombre: p.nombre,
    precio: p.precioCents / 100,
    reserva: reservaCents(p) / 100,
    modalidad: p.preventa ? 'reserva' : 'compra_directa',
    cantidad,
    imagen: p.imagen,
  }))
  return { lineas, avisos, carrito }
}

export type ModoPago = 'completo' | 'reserva'

export function resumenPago(lineas: readonly Linea[], modo: ModoPago) {
  let totalCents = 0
  let hoyCents = 0
  let entregaPreventa: string | null = null
  for (const { producto: p, cantidad } of lineas) {
    totalCents += p.precioCents * cantidad
    hoyCents += (modo === 'reserva' ? reservaCents(p) : p.precioCents) * cantidad
    if (p.preventa && p.fechaEntrega && (!entregaPreventa || p.fechaEntrega > entregaPreventa)) entregaPreventa = p.fechaEntrega
  }
  const hayPreventa = lineas.some((l) => l.producto.preventa)
  return {
    piezas: lineas.reduce((n, l) => n + l.cantidad, 0),
    totalCents,
    hoyCents,
    saldoCents: totalCents - hoyCents,
    hayPreventa,
    /** Mezcla piezas inmediatas y de preventa: el pedido sale completo cuando todo esté listo. */
    mixto: hayPreventa && lineas.some((l) => !l.producto.preventa),
    entregaPreventa,
  }
}

/** Ítems en el formato que espera `POST /pedidos` del legacy (montos en soles). */
export function itemsParaPedido(lineas: readonly Linea[], modo: ModoPago) {
  return lineas.map(({ producto: p, cantidad }) => {
    const reserva = modo === 'reserva' && p.preventa
    return {
      slug: p.slug,
      sku: p.sku ?? '',
      nombre: p.nombre,
      precio: p.precioCents / 100,
      reserva: (reserva ? reservaCents(p) : p.precioCents) / 100,
      modalidad: reserva ? ('reserva' as const) : ('compra_directa' as const),
      cantidad,
      imagen: p.imagen,
    }
  })
}

const soloDigitos = (v: unknown) => String(v ?? '').replace(/\D/g, '')

export const DatosClienteSchema = z
  .object({
    nombre: z
      .string()
      .trim()
      .transform((v) => v.replace(/\s+/g, ' '))
      .pipe(z.string().min(3, 'Ingresa tu nombre y apellidos.').max(120, 'El nombre es muy largo.')),
    dni: z.preprocess(soloDigitos, z.string().regex(/^\d{8}$/, 'El DNI debe tener 8 dígitos.')),
    whatsapp: z.preprocess(
      (v) => {
        const d = soloDigitos(v)
        return d.length === 11 && d.startsWith('51') ? d.slice(2) : d
      },
      z.string().regex(/^9\d{8}$/, 'Ingresa un celular de 9 dígitos que empiece con 9.'),
    ),
    tipo_entrega: z.enum(['local', 'provincia'], { error: 'Elige cómo recibirás tu pedido.' }),
    sede_shalom: z.string().trim().max(160, 'La agencia o sede es muy larga.').catch(''),
    direccion_adicional: z.string().trim().max(200, 'La nota es muy larga (máx. 200 caracteres).').catch(''),
  })
  .superRefine((d, ctx) => {
    if (d.tipo_entrega === 'provincia' && d.sede_shalom.length < 3)
      ctx.addIssue({ code: 'custom', path: ['sede_shalom'], message: 'Indica la agencia Shalom (o courier) y la sede de destino.' })
  })
export type DatosCliente = z.infer<typeof DatosClienteSchema>

/** Mismos formatos que acepta el legacy (multer + isSafeImageMime), hasta 5 MB. */
export const VOUCHER_TIPOS = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif'] as const
export const VOUCHER_MAX_BYTES = 5 * 1024 * 1024

export function validarVoucher(f: { type: string; size: number } | null | undefined): string | null {
  if (!f || f.size === 0) return 'Adjunta la captura de tu pago por Yape o Plin.'
  if (!(VOUCHER_TIPOS as readonly string[]).includes(f.type.toLowerCase())) return 'La captura debe ser una imagen JPG, PNG o WEBP.'
  if (f.size > VOUCHER_MAX_BYTES) return 'La imagen pesa más de 5 MB. Envía una captura de pantalla.'
  return null
}
