import type { Metadata, Viewport } from 'next'
import { DM_Sans, Geist, Geist_Mono } from 'next/font/google'
import { connection } from 'next/server'
import './erp.css'

const geist = Geist({ subsets: ['latin'], variable: '--font-geist', display: 'swap' })
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono', display: 'swap' })
const dmSans = DM_Sans({ subsets: ['latin'], variable: '--font-dm-sans', display: 'swap' })

export const metadata: Metadata = {
  title: { default: 'ERP', template: '%s · ERP' },
  robots: { index: false, follow: false },
}

export const viewport: Viewport = {
  themeColor: '#00355F',
}

/**
 * El ERP usa CSP con nonce por request (src/proxy.ts). Un nonce solo puede
 * aplicarse a HTML generado en la petición, así que el ERP completo se renderiza
 * por request: sin shell estático (`instant = false`) y esperando la conexión.
 * Es lo correcto para un panel privado: nada de datos del ERP queda en caché
 * compartida.
 */
export const instant = false

export default async function ErpRootLayout({ children }: { children: React.ReactNode }) {
  await connection()
  return (
    <html lang="es-PE" className={`${geist.variable} ${geistMono.variable} ${dmSans.variable}`}>
      <body>{children}</body>
    </html>
  )
}
