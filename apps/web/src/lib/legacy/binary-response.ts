import 'server-only'
import { requireAuth } from '@/lib/auth/dal'
import { LegacyApiError, legacyFetchBinary, negocioPath } from './client'

/**
 * Sirve un archivo privado del legacy (p. ej. un comprobante de pago) a través
 * del BFF, con la sesión del usuario. El navegador nunca recibe el token.
 * Cabeceras defensivas: sin caché compartida, sin sniffing y con CSP `sandbox`
 * por si un archivo malicioso se hiciera pasar por imagen.
 */
export async function serveLegacyFile(resource: string): Promise<Response> {
  const auth = await requireAuth()
  try {
    const file = await legacyFetchBinary(negocioPath(resource, auth.user.negocioSlug), auth.token)
    return new Response(file.body, {
      headers: {
        'Content-Type': file.contentType,
        'Content-Disposition': 'inline',
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
        'Cross-Origin-Resource-Policy': 'same-origin',
      },
    })
  } catch (err) {
    const status = err instanceof LegacyApiError ? err.status : 500
    if (status === 401) return new Response('Sesión expirada.', { status: 401 })
    return new Response(status === 404 ? 'Comprobante no disponible.' : 'No se pudo cargar el archivo.', {
      status: status === 404 ? 404 : 502,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
    })
  }
}

/** Ids de ruta: solo enteros positivos (evita path traversal hacia otras rutas del legacy). */
export function parseRouteId(value: string): number | null {
  return /^[1-9]\d{0,9}$/.test(value) ? Number(value) : null
}
