import { NextResponse, type NextRequest } from 'next/server'

/**
 * Proxy (antes "middleware") del ERP.
 *
 * 1. CSP estricta con nonce por request en todo `/admin`: solo se ejecutan los
 *    scripts que Next firma con el nonce. Un XSS inyectado no corre.
 * 2. Comprobación OPTIMISTA de sesión: si no existe la cookie, redirige al login
 *    sin renderizar nada. La validación real (descifrado y expiración) ocurre en
 *    `lib/auth/dal.ts`, cerca de los datos.
 *
 * La tienda pública usa una CSP estática (ver `next.config.ts`) para poder
 * servirse desde caché.
 */

const SESSION_COOKIES = ['__Host-erp_session', 'erp_session']

function buildAdminCsp(nonce: string, isDev: boolean): string {
  return [
    `default-src 'self'`,
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? ` 'unsafe-eval'` : ''}`,
    // Next inyecta estilos en línea con el nonce; Tailwind se sirve como archivo.
    `style-src 'self' 'nonce-${nonce}'`,
    `img-src 'self' blob: data:`,
    `font-src 'self'`,
    `connect-src 'self'${isDev ? ' ws:' : ''}`,
    `object-src 'none'`,
    `base-uri 'self'`,
    `form-action 'self'`,
    `frame-ancestors 'none'`,
    ...(isDev ? [] : ['upgrade-insecure-requests']),
  ].join('; ')
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  const isLogin = pathname === '/admin/login'
  const hasSessionCookie = SESSION_COOKIES.some((name) => request.cookies.has(name))

  if (!isLogin && !hasSessionCookie) {
    const loginUrl = new URL('/admin/login', request.url)
    return NextResponse.redirect(loginUrl)
  }

  // Archivos privados (comprobantes): su Route Handler define una CSP más
  // estricta (`sandbox`) y su caché; el proxy no debe sobrescribirlas.
  if (/\/(comprobante|evidencia|exportar)$/.test(pathname)) {
    const response = NextResponse.next()
    response.headers.set('X-Robots-Tag', 'noindex, nofollow')
    return response
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString('base64')
  const csp = buildAdminCsp(nonce, process.env.NODE_ENV === 'development')

  const requestHeaders = new Headers(request.headers)
  requestHeaders.set('x-nonce', nonce)
  requestHeaders.set('Content-Security-Policy', csp)

  const response = NextResponse.next({ request: { headers: requestHeaders } })
  response.headers.set('Content-Security-Policy', csp)
  response.headers.set('Cache-Control', 'no-store')
  response.headers.set('X-Robots-Tag', 'noindex, nofollow')
  return response
}

export const config = {
  matcher: [
    {
      source: '/admin/:path*',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
}
