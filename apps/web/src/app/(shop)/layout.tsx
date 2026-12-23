import type { Metadata, Viewport } from 'next'
import { Inter, Playfair_Display } from 'next/font/google'
import { MARCA } from '@/lib/tienda/marca'
import { Suspense } from 'react'
import { Encabezado } from './_components/encabezado'
import { MetaPixel } from './_components/meta-pixel'
import { Pie } from './_components/pie'
import './shop.css'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' })
const playfair = Playfair_Display({ subsets: ['latin'], variable: '--font-playfair', display: 'swap' })

export const metadata: Metadata = {
  metadataBase: new URL(MARCA.url),
  title: { default: `${MARCA.nombre} · ${MARCA.lema}`, template: `%s · ${MARCA.nombre}` },
  description: 'Tazas y cerámica artesanal pintada a mano en Trujillo. Envíos a todo el Perú con Shalom y recojo gratis en el taller.',
  openGraph: { siteName: MARCA.nombre, locale: 'es_PE', type: 'website', images: [MARCA.logo] },
  icons: { icon: MARCA.logo },
}

export const viewport: Viewport = {
  themeColor: '#F9F6F0',
}

/** Root layout de la tienda pública (independiente del ERP). */
export default function ShopRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-PE" className={`${inter.variable} ${playfair.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-full focus:bg-brand-ink focus:px-4 focus:py-2 focus:text-brand-cream">
          Saltar al contenido
        </a>
        <Encabezado />
        <main id="contenido" className="flex-1">
          {children}
        </main>
        <Pie />
        <Suspense fallback={null}>
          <MetaPixel />
        </Suspense>
      </body>
    </html>
  )
}
