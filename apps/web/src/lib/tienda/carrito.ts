'use client'

import { useSyncExternalStore } from 'react'
import { ItemCarritoSchema, type ItemCarrito } from './schema'
import { conversion } from './pixel'

/**
 * Carrito en `localStorage`, con la MISMA clave y forma que la tienda legacy: así la
 * reserva legacy (/pedido, aún no migrada) lee lo que se agrega aquí y viceversa.
 * Montos en soles (como el legacy), no en céntimos. El checkout recalcula precios.
 */
export const CART_KEY = 'artesanitas_cart_v1'
const EVENTO = 'artesanitas:carrito'
const VACIO: ItemCarrito[] = []

let cacheRaw: string | null = null
let cacheItems: ItemCarrito[] = VACIO

function leer(): ItemCarrito[] {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(CART_KEY)
  } catch {
    return VACIO
  }
  if (raw === cacheRaw) return cacheItems
  cacheRaw = raw
  try {
    const data: unknown = raw ? JSON.parse(raw) : []
    cacheItems = Array.isArray(data) ? data.flatMap((x) => (ItemCarritoSchema.safeParse(x).success ? [ItemCarritoSchema.parse(x)] : [])) : VACIO
  } catch {
    cacheItems = VACIO
  }
  return cacheItems
}

/** Lectura puntual del carrito guardado (fuera de React). */
export const leerCarrito = (): readonly ItemCarrito[] => leer()

function escribir(items: ItemCarrito[]) {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(items))
  } catch {
    /* modo privado o cuota llena: el carrito vive solo en esta página */
  }
  window.dispatchEvent(new Event(EVENTO))
}

function suscribir(cb: () => void) {
  const onStorage = (e: StorageEvent) => e.key === CART_KEY && cb()
  window.addEventListener(EVENTO, cb)
  window.addEventListener('storage', onStorage)
  return () => {
    window.removeEventListener(EVENTO, cb)
    window.removeEventListener('storage', onStorage)
  }
}

export function useCarrito(): ItemCarrito[] {
  return useSyncExternalStore(suscribir, leer, () => VACIO)
}

export interface ProductoParaCarrito {
  slug: string
  sku: string | null
  nombre: string
  precioCents: number
  preventa: boolean
  imagen: string
  /** Tope de piezas (stock, o 50 si se vende sin stock). */
  max: number
}

export function agregar(p: ProductoParaCarrito, cantidad = 1) {
  const items = [...leer()]
  const i = items.findIndex((x) => x.slug === p.slug)
  const precio = p.precioCents / 100
  const reserva = p.preventa ? Math.min(30, precio) : precio
  const modalidad = p.preventa ? 'reserva' : 'compra_directa'
  const tope = Math.max(1, Math.min(50, p.max))
  if (i >= 0) items[i] = { ...items[i], precio, reserva, modalidad, cantidad: Math.min(tope, items[i].cantidad + cantidad) }
  else items.push({ slug: p.slug, sku: p.sku ?? '', nombre: p.nombre, precio, reserva, modalidad, cantidad: Math.min(tope, cantidad), imagen: p.imagen })
  escribir(items)
  conversion('AddToCart', { content_ids: [p.slug], content_name: p.nombre, content_type: 'product', value: Math.round(precio * cantidad * 100) / 100, currency: 'PEN' })
}

export function cambiarCantidad(slug: string, delta: number) {
  escribir(leer().flatMap((x) => (x.slug !== slug ? [x] : x.cantidad + delta <= 0 ? [] : [{ ...x, cantidad: Math.min(50, x.cantidad + delta) }])))
}

export function quitar(slug: string) {
  escribir(leer().filter((x) => x.slug !== slug))
}

/** Reemplaza el carrito (el checkout guarda la versión contrastada con el catálogo). */
export function guardarCarrito(items: ItemCarrito[]) {
  escribir(items)
}

export function vaciarCarrito() {
  escribir([])
}

/** Resumen para el panel; el checkout muestra los montos definitivos. */
export function totales(items: readonly ItemCarrito[]) {
  return {
    piezas: items.reduce((n, x) => n + x.cantidad, 0),
    totalCents: items.reduce((n, x) => n + Math.round(x.precio * 100) * x.cantidad, 0),
    hayPreventa: items.some((x) => x.modalidad === 'reserva'),
  }
}
