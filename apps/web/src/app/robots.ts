import type { MetadataRoute } from 'next'
import { MARCA } from '@/lib/tienda/marca'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: ['/', '/api/negocios/artesanitas/productos/*/foto/'], disallow: ['/admin', '/api/', '/checkout', '/pedido', '/registros', '/taller-artesano'] }],
    sitemap: `${MARCA.url}/sitemap.xml`,
    host: MARCA.url,
  }
}
