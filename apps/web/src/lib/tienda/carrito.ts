'use client'

import { useSyncExternalStore } from 'react'
import { ItemCarritoSchema, type ItemCarrito } from './schema'

/**
 * Carrito en `localStorage`, con la MISMA clave y forma que la tienda legacy: así
 * el checkout y la reserva actuales (/checkout, /pedido) leen lo que se agrega aquí
 * mientras se migran. Montos en soles (como el legacy), no en céntimos.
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
}

export function agregar(p: ProductoParaCarrito, cantidad = 1) {
  const items = [...leer()]
  const i = items.findIndex((x) => x.slug === p.slug)
  const precio = p.precioCents / 100
  const reserva = p.preventa ? Math.min(30, precio) : precio
  const modalidad = p.preventa ? 'reserva' : 'compra_directa'
  if (i >= 0) items[i] = { ...items[i], precio, reserva, modalidad, cantidad: Math.min(50, items[i].cantidad + cantidad) }
  else items.push({ slug: p.slug, sku: p.sku ?? '', nombre: p.nombre, precio, reserva, modalidad, cantidad: Math.min(50, cantidad), imagen: p.imagen })
  escribir(items)
}

export function cambiarCantidad(slug: string, delta: number) {
  escribir(leer().flatMap((x) => (x.slug !== slug ? [x] : x.cantidad + delta <= 0 ? [] : [{ ...x, cantidad: Math.min(50, x.cantidad + delta) }])))
}

export function quitar(slug: string) {
  escribir(leer().filter((x) => x.slug !== slug))
}

/**
 * Igual que la tienda legacy, el carrito puede tener dos pedidos que se pagan por separado:
 * `/checkout` cobra solo la entrega inmediata (100%) y deja las piezas en preventa en el
 * carrito; `/pedido` reserva la preventa (S/ 30 por pieza, saldo al recibir).
 */
export function totales(items: readonly ItemCarrito[]) {
  const cents = (n: number) => Math.round(n * 100)
  const directos = items.filter((x) => x.modalidad === 'compra_directa')
  const reservas = items.filter((x) => x.modalidad === 'reserva')
  const suma = (xs: readonly ItemCarrito[], f: (x: ItemCarrito) => number) => xs.reduce((n, x) => n + cents(f(x)) * x.cantidad, 0)
  const directoCents = suma(directos, (x) => x.precio)
  const reservaTotalCents = suma(reservas, (x) => x.precio)
  const reservaHoyCents = suma(reservas, (x) => x.reserva)
  return {
    piezas: items.reduce((n, x) => n + x.cantidad, 0),
    totalCents: directoCents + reservaTotalCents,
    directoCents,
    reservaTotalCents,
    reservaHoyCents,
    saldoCents: reservaTotalCents - reservaHoyCents,
    mixto: directos.length > 0 && reservas.length > 0,
    destino: directos.length ? ('/checkout' as const) : ('/pedido' as const),
  }
}
