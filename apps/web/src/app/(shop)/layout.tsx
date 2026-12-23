import type { Metadata, Viewport } from 'next'
import { Inter, Playfair_Display } from 'next/font/google'
import './shop.css'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' })
const playfair = Playfair_Display({ subsets: ['latin'], variable: '--font-playfair', display: 'swap' })

export const metadata: Metadata = {
  metadataBase: new URL('https://artesanitas.lospilares.pe'),
  title: { default: 'Artesanitas Perú · Cerámica con alma de artista', template: '%s · Artesanitas Perú' },
  description: 'Tazas y cerámica artesanal pintada a mano en Trujillo. Envíos a todo el Perú con Shalom.',
}

export const viewport: Viewport = {
  themeColor: '#F9F6F0',
}

/** Root layout de la tienda pública (independiente del ERP). */
export default function ShopRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-PE" className={`${inter.variable} ${playfair.variable}`}>
      <body>{children}</body>
    </html>
  )
}
