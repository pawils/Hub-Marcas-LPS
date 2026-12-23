/**
 * Píxel de Meta de la tienda (mismos IDs y eventos que el legacy).
 * - PageView y ViewContent de colección van a los dos píxeles (`track`).
 * - Las conversiones van solo al píxel de Artesanitas (`trackSingle`), como en el legacy.
 * - Purchase usa `eventID = codigo_pedido`, el mismo `event_id` que envía la CAPI del servidor
 *   (Meta deduplica). Solo carga el script real en el dominio de producción; en local y en
 *   pruebas los eventos quedan en `window.__pixelLog` y en la consola.
 */
export const PIXELES = { lpsSitio: '1563612551863150', artesanitas: '851775257895823' } as const
export const HOST_PRODUCCION = 'artesanitas.lospilares.pe'

type Args = [string, ...unknown[]]
type Fbq = ((...args: Args) => void) & { callMethod?: (...a: unknown[]) => void; queue?: unknown[]; push?: unknown; loaded?: boolean; version?: string }
declare global {
  interface Window {
    fbq?: Fbq
    _fbq?: Fbq
    __pixelLog?: Args[]
  }
}

export function pixelReal(hostname: string): boolean {
  return hostname === HOST_PRODUCCION || process.env.NEXT_PUBLIC_META_PIXEL_FORZAR === '1'
}

/** Crea `fbq` una sola vez: real (carga fbevents.js) o de prueba (solo registra). */
export function iniciarPixel(): void {
  if (typeof window === 'undefined' || window.fbq) return
  if (!pixelReal(window.location.hostname)) {
    window.__pixelLog = []
    window.fbq = (...args: Args) => {
      window.__pixelLog!.push(args)
      console.info('[pixel de prueba]', ...args)
    }
  } else {
    const q: Args[] = []
    const f: Fbq = (...args: Args) => (f.callMethod ? f.callMethod(...args) : q.push(args))
    f.queue = q
    f.push = f
    f.loaded = true
    f.version = '2.0'
    window.fbq = f
    window._fbq = f
    const s = document.createElement('script')
    s.async = true
    s.src = 'https://connect.facebook.net/en_US/fbevents.js'
    document.head.appendChild(s)
  }
  window.fbq('init', PIXELES.lpsSitio)
  window.fbq('init', PIXELES.artesanitas)
}

function fbq(...args: Args) {
  try {
    window.fbq?.(...args)
  } catch {
    /* el píxel nunca rompe la tienda */
  }
}

/** Evento a los dos píxeles (PageView, ViewContent de colección). */
export const eventoGeneral = (nombre: string, datos?: Record<string, unknown>) => fbq('track', nombre, ...(datos ? [datos] : []))

/** Conversión solo al píxel de Artesanitas. */
export function conversion(nombre: string, datos?: Record<string, unknown>, opciones?: { eventID: string }) {
  fbq('trackSingle', PIXELES.artesanitas, nombre, ...(datos || opciones ? [datos ?? {}] : []), ...(opciones ? [opciones] : []))
}

/** Purchase una sola vez por pedido en esta pestaña (recargar la confirmación no lo repite). */
export function compra(codigo: string, valorSoles: number, slugs: readonly string[]) {
  const clave = `pixel_purchase_${codigo}`
  try {
    if (sessionStorage.getItem(clave)) return
    sessionStorage.setItem(clave, '1')
  } catch {
    /* sin sessionStorage: se envía igual */
  }
  conversion('Purchase', { value: Math.round(valorSoles * 100) / 100, currency: 'PEN', content_ids: [...slugs], content_type: 'product' }, { eventID: codigo })
}

/** Cookies `_fbp`/`_fbc` del píxel para la CAPI del servidor (mejor coincidencia del Purchase). */
export function cookiesMeta(cookie: string): { fbp?: string; fbc?: string } {
  const out: { fbp?: string; fbc?: string } = {}
  for (const parte of cookie.split(';')) {
    const [k, ...v] = parte.trim().split('=')
    const val = decodeURIComponent(v.join('='))
    if (k === '_fbp' && /^fb\.\d\.\d+\.\d+$/.test(val)) out.fbp = val
    if (k === '_fbc' && /^fb\.\d\.\d+\.[\w-]{1,500}$/.test(val)) out.fbc = val
  }
  return out
}
