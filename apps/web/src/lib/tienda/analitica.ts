/**
 * Medición de la tienda: Píxel de Meta y Google Analytics 4, ambos solo de Artesanitas
 * (ya no comparte el píxel de Los Pilares).
 *
 * - IDs por variables públicas de build: `NEXT_PUBLIC_META_PIXEL_ID` (por defecto el píxel de
 *   Artesanitas guardado en `negocios.meta_pixel_id`) y `NEXT_PUBLIC_GA_ID` (G-XXXXXXX; sin él
 *   no se carga Google Analytics).
 * - Purchase/purchase usan el código de pedido como ID (`eventID` de Meta = `event_id` de la
 *   CAPI del servidor → Meta deduplica; `transaction_id` en GA4).
 * - Solo se cargan los scripts reales en el dominio de producción; en local y en pruebas los
 *   eventos quedan en `window.__analiticaLog` y en la consola.
 */
export const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || '851775257895823'
export const GA_ID = process.env.NEXT_PUBLIC_GA_ID || ''
export const HOST_PRODUCCION = 'artesanitas.lospilares.pe'

type Args = [string, ...unknown[]]
type Fbq = ((...args: Args) => void) & { callMethod?: (...a: unknown[]) => void; queue?: unknown[]; push?: unknown; loaded?: boolean; version?: string }
declare global {
  interface Window {
    fbq?: Fbq
    _fbq?: Fbq
    dataLayer?: unknown[]
    gtag?: (...args: unknown[]) => void
    __analiticaLog?: unknown[][]
  }
}

export function medicionReal(hostname: string): boolean {
  return hostname === HOST_PRODUCCION || process.env.NEXT_PUBLIC_ANALITICA_FORZAR === '1'
}

function cargarScript(src: string) {
  const s = document.createElement('script')
  s.async = true
  s.src = src
  document.head.appendChild(s)
}

/** Prepara `fbq` y `gtag` una sola vez (reales o de prueba). */
export function iniciarAnalitica(): void {
  if (typeof window === 'undefined' || window.fbq) return
  const real = medicionReal(window.location.hostname)
  if (!real) {
    const log = (window.__analiticaLog = [] as unknown[][])
    window.fbq = (...args: Args) => {
      log.push(['meta', ...args])
      console.info('[meta de prueba]', ...args)
    }
    window.gtag = (...args: unknown[]) => {
      log.push(['ga', ...args])
      console.info('[ga de prueba]', ...args)
    }
  } else {
    const q: Args[] = []
    const f: Fbq = (...args: Args) => (f.callMethod ? f.callMethod(...args) : q.push(args))
    Object.assign(f, { queue: q, push: f, loaded: true, version: '2.0' })
    window.fbq = window._fbq = f
    cargarScript('https://connect.facebook.net/en_US/fbevents.js')
    if (GA_ID) {
      window.dataLayer = window.dataLayer || []
      // gtag.js necesita recibir el objeto `arguments`, no un array.
      window.gtag = function gtag() {
        // eslint-disable-next-line prefer-rest-params
        window.dataLayer!.push(arguments)
      }
      cargarScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`)
    }
  }
  window.fbq('init', META_PIXEL_ID)
  if (window.gtag && (GA_ID || !real)) {
    window.gtag('js', new Date())
    // page_view lo enviamos a mano en cada navegación (la tienda es una SPA).
    window.gtag('config', GA_ID || 'G-PRUEBA', { send_page_view: false })
  }
}

const seguro = (fn: () => void) => {
  try {
    fn()
  } catch {
    /* la medición nunca rompe la tienda */
  }
}
const meta = (...args: Args) => seguro(() => window.fbq?.(...args))
const ga = (evento: string, datos: Record<string, unknown>) => seguro(() => window.gtag?.('event', evento, datos))

export interface ItemMedido {
  slug: string
  nombre?: string
  precioSoles: number
  cantidad: number
}
const r2 = (n: number) => Math.round(n * 100) / 100
const total = (items: readonly ItemMedido[]) => r2(items.reduce((t, i) => t + i.precioSoles * i.cantidad, 0))
const itemsGa = (items: readonly ItemMedido[]) => items.map((i) => ({ item_id: i.slug, item_name: i.nombre ?? i.slug, price: r2(i.precioSoles), quantity: i.cantidad }))

export const medir = {
  pagina(ruta: string) {
    meta('track', 'PageView')
    ga('page_view', { page_path: ruta, page_location: window.location.href, page_title: document.title })
  },
  verProducto(i: ItemMedido) {
    meta('track', 'ViewContent', { content_ids: [i.slug], content_name: i.nombre, content_type: 'product', value: r2(i.precioSoles), currency: 'PEN' })
    ga('view_item', { currency: 'PEN', value: r2(i.precioSoles), items: itemsGa([i]) })
  },
  verColeccion(nombre: string) {
    meta('track', 'ViewContent', { content_name: nombre, content_category: 'Tazas Artesanales' })
    ga('view_item_list', { item_list_name: nombre })
  },
  agregarCarrito(i: ItemMedido) {
    meta('track', 'AddToCart', { content_ids: [i.slug], content_name: i.nombre, content_type: 'product', value: total([i]), currency: 'PEN' })
    ga('add_to_cart', { currency: 'PEN', value: total([i]), items: itemsGa([i]) })
  },
  iniciarCheckout(items: readonly ItemMedido[]) {
    meta('track', 'InitiateCheckout', { content_ids: items.map((i) => i.slug), num_items: items.reduce((n, i) => n + i.cantidad, 0), value: total(items), currency: 'PEN' })
    ga('begin_checkout', { currency: 'PEN', value: total(items), items: itemsGa(items) })
  },
  /** Una sola vez por pedido en esta pestaña (recargar la confirmación no lo repite). `valorSoles` = lo pagado. */
  compra(codigo: string, valorSoles: number, items: readonly ItemMedido[]) {
    const clave = `analitica_compra_${codigo}`
    try {
      if (sessionStorage.getItem(clave)) return
      sessionStorage.setItem(clave, '1')
    } catch {
      /* sin sessionStorage: se envía igual */
    }
    meta('track', 'Purchase', { value: r2(valorSoles), currency: 'PEN', content_ids: items.map((i) => i.slug), content_type: 'product' }, { eventID: codigo })
    ga('purchase', { transaction_id: codigo, currency: 'PEN', value: r2(valorSoles), items: itemsGa(items) })
  },
  inscripcion(taller: string, valorSoles: number) {
    meta('track', 'Lead', { content_name: taller, value: r2(valorSoles), currency: 'PEN' })
    ga('generate_lead', { currency: 'PEN', value: r2(valorSoles), lead_source: 'inscripcion_taller', item_name: taller })
  },
  contactoWhatsapp(ruta: string) {
    meta('track', 'Contact')
    ga('contact_whatsapp', { page_path: ruta })
  },
}

/** Cookies `_fbp`/`_fbc` del píxel para la CAPI del servidor (mejor coincidencia del Purchase). */
export function cookiesMeta(cookie: string): { fbp?: string; fbc?: string } {
  const out: { fbp?: string; fbc?: string } = {}
  for (const parte of cookie.split(';')) {
    const [k, ...v] = parte.trim().split('=')
    let val = ''
    try {
      val = decodeURIComponent(v.join('='))
    } catch {
      continue
    }
    if (k === '_fbp' && /^fb\.\d\.\d+\.\d+$/.test(val)) out.fbp = val
    if (k === '_fbc' && /^fb\.\d\.\d+\.[\w-]{1,500}$/.test(val)) out.fbc = val
  }
  return out
}
