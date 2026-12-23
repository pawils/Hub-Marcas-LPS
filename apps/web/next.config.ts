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
  `img-src 'self' blob: data: https://www.facebook.com https://www.googletagmanager.com`,
  `font-src 'self'`,
  `connect-src 'self'${isDev ? ' ws:' : ''} https://www.google-analytics.com https://*.google-analytics.com https://www.facebook.com https://api.mercadopago.com`,
  `frame-src https://www.googletagmanager.com https://*.mercadopago.com https://*.mercadopago.com.pe`,
  `object-src 'none'`,
  `base-uri 'self'`,
  `form-action 'self' https://*.mercadopago.com.pe https://*.mercadopago.com`,
  `frame-ancestors 'none'`,
  ...(isDev ? [] : ['upgrade-insecure-requests']),
].join('; ')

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
    serverActions: {
      // Comprobantes de pago de hasta 5 MB (límite del legacy) + margen del multipart.
      bodySizeLimit: '6mb',
    },
  },
  partialPrefetching: true,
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
      // Todo excepto /admin (que recibe su CSP con nonce desde el proxy).
      { source: '/((?!admin).*)', headers: [{ key: 'Content-Security-Policy', value: shopCsp }] },
    ]
  },
  /**
   * Durante la migración, lo que Next aún no implementa se sirve desde el
   * backend legacy bajo el mismo dominio: API (incluidos los webhooks de
   * Mercado Pago y el portal de artesanos) e imágenes. `fallback` hace que
   * primero se busquen las rutas de Next.
   */
  async rewrites() {
    return {
      beforeFiles: [],
      afterFiles: [],
      fallback: [
        { source: '/api/negocios/:path*', destination: `${legacyApiUrl}/api/negocios/:path*` },
        { source: '/imagenes/:path*', destination: `${legacyApiUrl}/imagenes/:path*` },
      ],
    }
  },
}

export default nextConfig
