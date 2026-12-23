import type { NextConfig } from 'next'

const isDev = process.env.NODE_ENV === 'development'
const legacyApiUrl = process.env.LEGACY_API_URL ?? 'http://localhost:3000'

/**
 * CSP de la tienda pública. Es estática (sin nonce) para que las páginas puedan
 * prerenderizarse y servirse desde caché. Permite solo los orígenes de analítica
 * y pagos que la tienda necesita. El ERP (`/admin`) recibe una CSP más estricta,
 * con nonce, desde `src/proxy.ts`.
 */
const shopCsp = [
  `default-src 'self'`,
  `script-src 'self' 'unsafe-inline'${isDev ? ` 'unsafe-eval'` : ''} https://www.googletagmanager.com https://connect.facebook.net https://sdk.mercadopago.com`,
  `style-src 'self' 'unsafe-inline'`,
  `img-src 'self' blob: data: https://www.facebook.com https://www.googletagmanager.com https://*.google-analytics.com`,
  `font-src 'self'`,
  `connect-src 'self'${isDev ? ' ws:' : ''} https://www.google-analytics.com https://*.google-analytics.com https://www.facebook.com https://api.mercadopago.com`,
  `frame-src https://www.googletagmanager.com https://*.mercadopago.com https://*.mercadopago.com.pe`,
  `object-src 'none'`,
  `base-uri 'self'`,
  `form-action 'self' https://*.mercadopago.com.pe https://*.mercadopago.com`,
  `frame-ancestors 'none'`,
  ...(isDev ? [] : ['upgrade-insecure-requests']),
].join('; ')

/**
 * Páginas que aún sirve el legacy (vía `fallback` abajo). Tienen scripts y fuentes
 * propias, así que NO reciben la CSP de la tienda Next. Al migrar una, se quita de aquí.
 */
const LEGACY_PAGES = ['registros', 'taller-artesano', 'artesanitas', 'js/', 'sw\\.js', 'manifest\\.json']

const securityHeaders = [
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=(), browsing-topics=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
]

const nextConfig: NextConfig = {
  cacheComponents: true,
  experimental: {
    // Reenvíos al legacy (rewrites): 60 s en vez de 30 s. Crear un pedido espera el análisis
    // IA del comprobante (el legacy lo corta a los 15 s); cortar antes haría que el cliente vea
    // un error con el pedido ya creado y reintente.
    proxyTimeout: 60_000,
    serverActions: {
      // Comprobantes de pago de hasta 5 MB (límite del legacy) + margen del multipart.
      bodySizeLimit: '6mb',
    },
  },
  partialPrefetching: true,
  images: {
    // Solo las fotos estáticas del legacy y sin query string (evita abuso del optimizador).
    // Las subidas desde el PIM ya llegan comprimidas a WebP: se sirven sin optimizar.
    localPatterns: [{ pathname: '/imagenes/**', search: '' }],
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 60 * 60 * 24,
  },
  poweredByHeader: false,
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      // Todo excepto /admin (CSP con nonce desde el proxy) y las páginas que aún sirve el legacy.
      { source: `/((?!admin|${LEGACY_PAGES.join('|')}).*)`, headers: [{ key: 'Content-Security-Policy', value: shopCsp }] },
    ]
  },
  /**
   * Durante la migración, lo que Next aún no implementa se sirve desde el
   * backend legacy bajo el mismo dominio: API (incluidos los webhooks de
   * Mercado Pago y el portal de artesanos) e imágenes. `fallback` hace que
   * primero se busquen las rutas de Next.
   */
  /**
   * 301 de URLs antiguas (los mismos que hoy responde Express, más los `.html`
   * que el legacy aún servía con las páginas viejas). Next conserva la query
   * (UTMs, fbclid, ?codigo=, ?producto=). `/registros` y `/taller-artesano` siguen en el legacy.
   */
  async redirects() {
    const a = (destination: string, ...sources: string[]) => sources.map((source) => ({ source, destination, statusCode: 301 as const }))
    return [
      ...a('/', '/index.html', '/artesanitas', '/artesanitas-peru', '/artesanitas-peru.html'),
      ...a('/pedido', '/pedido.html', '/artesanitas-pedido', '/artesanitas-pedido.html', '/artesanitas/pedido'),
      ...a('/checkout', '/checkout.html', '/artesanitas-checkout', '/artesanitas-checkout.html', '/artesanitas/checkout'),
      ...a('/seguimiento', '/seguimiento.html', '/artesanitas-seguimiento', '/artesanitas-seguimiento.html', '/artesanitas/seguimiento'),
      ...a('/inscripcion', '/inscripcion.html', '/artesanitas-inscripcion', '/artesanitas-inscripcion.html', '/artesanitas/inscripcion'),
      ...a('/rapunzel', '/rapunzel.html', '/coleccion/rapunzel'),
      ...a('/libro-de-reclamaciones', '/libro-de-reclamaciones.html', '/reclamaciones', '/libro-reclamaciones', '/artesanitas-reclamaciones', '/artesanitas/libro-de-reclamaciones'),
      ...a('/talleres', '/cumpleanos', '/talleres-de-ceramica'),
      ...a('/registros', '/artesanitas-registros', '/artesanitas-registros.html', '/artesanitas/registros'),
      ...a('/producto/:slug', '/artesanitas/producto/:slug', '/artesanitas-peru/producto/:slug'),
    ]
  },

  async rewrites() {
    return {
      beforeFiles: [],
      afterFiles: [],
      fallback: [
        { source: '/api/negocios/:path*', destination: `${legacyApiUrl}/api/negocios/:path*` },
        { source: '/imagenes/:path*', destination: `${legacyApiUrl}/imagenes/:path*` },
        // Lo que Next aún no implementa (checkout, reserva, rastreo, landings, ERP antiguo,
        // scripts): lo responde el legacy en el mismo dominio, con el carrito compartido.
        { source: '/:path*', destination: `${legacyApiUrl}/:path*` },
      ],
    }
  },
}

export default nextConfig
