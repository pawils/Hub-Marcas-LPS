import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Rastreo } from './_components/rastreo'

export const metadata: Metadata = {
  title: 'Rastrear mi pedido',
  description: 'Consulta en qué etapa va tu pedido de Artesanitas con tu código o tu DNI.',
  robots: { index: false },
}

export default function SeguimientoPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <h1 className="font-serif text-3xl text-brand-ink md:text-4xl">Rastrear mi pedido</h1>
      <p className="mt-2 max-w-2xl text-brand-muted">Ingresa tu código de pedido o tu DNI para ver en qué etapa va tu pieza y tu guía de envío.</p>
      {/* El buscador lee ?codigo= en el navegador: la página es estática y la consulta va directo al servidor. */}
      <Suspense fallback={<div className="mt-6 h-14 animate-pulse rounded-full bg-brand-sand" aria-busy="true" />}>
        <Rastreo />
      </Suspense>
    </div>
  )
}
