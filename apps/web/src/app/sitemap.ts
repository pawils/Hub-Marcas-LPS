import type { MetadataRoute } from 'next'
import { obtenerCatalogo } from '@/lib/tienda/api'
import { MARCA } from '@/lib/tienda/marca'

/** Páginas públicas indexables + una entrada por producto vendible. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const fijas: MetadataRoute.Sitemap = [
    { url: MARCA.url, changeFrequency: 'daily', priority: 1 },
    { url: `${MARCA.url}/rapunzel`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${MARCA.url}/talleres`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${MARCA.url}/inscripcion`, changeFrequency: 'weekly', priority: 0.5 },
    { url: `${MARCA.url}/libro-de-reclamaciones`, changeFrequency: 'yearly', priority: 0.2 },
  ]
  const catalogo = await obtenerCatalogo()
  if (!catalogo.ok) return fijas
  return [
    ...fijas,
    ...catalogo.productos
      .filter((p) => !p.agotado)
      .map((p) => ({ url: `${MARCA.url}/producto/${p.slug}`, changeFrequency: 'weekly' as const, priority: 0.7, images: p.conFoto ? p.imagenes.slice(0, 3).map((i) => `${MARCA.url}${encodeURI(i)}`) : undefined })),
  ]
}
