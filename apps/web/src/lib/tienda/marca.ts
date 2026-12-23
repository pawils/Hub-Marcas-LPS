/** Datos públicos de la marca (brand.config.json de Artesanitas). */
export const MARCA = {
  nombre: 'Artesanitas Perú',
  lema: 'Cerámica con alma de artista',
  ciudad: 'Trujillo, Perú',
  whatsapp: '51929938466',
  email: 'artesanitasperu@gmail.com',
  instagram: 'https://www.instagram.com/artesanitas.peru',
  logo: '/imagenes/Artesanitas/logo_artesanitas.peru.jpg',
  url: 'https://artesanitas.lospilares.pe',
} as const

export function enlaceWhatsapp(texto: string): string {
  return `https://wa.me/${MARCA.whatsapp}?text=${encodeURIComponent(texto)}`
}

export function soles(cents: number): string {
  return `S/ ${(cents / 100).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}
