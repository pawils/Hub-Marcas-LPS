import type { Metadata } from 'next'
import { Suspense } from 'react'
import { obtenerProveedor } from '@/lib/tienda/api'
import { Libro } from './_components/libro'

export const metadata: Metadata = {
  title: 'Libro de Reclamaciones',
  description: 'Libro de Reclamaciones virtual de Artesanitas Perú conforme al Código de Protección y Defensa del Consumidor.',
}

export default function LibroPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <header className="print:hidden">
        <p className="text-xs font-semibold uppercase tracking-wider text-brand-terracota">Hoja de Reclamación virtual</p>
        <h1 className="mt-1 font-serif text-3xl text-brand-ink md:text-4xl">Libro de Reclamaciones</h1>
        <p className="mt-2 max-w-2xl text-sm text-brand-muted">
          Conforme a la Ley N.º 29571, el D.S. N.º 011-2011-PCM y el D.S. N.º 101-2022-PCM. Respondemos en un plazo máximo de 15 días hábiles.
        </p>
      </header>
      <Suspense fallback={<div className="mt-6 h-96 animate-pulse rounded-3xl bg-brand-sand" aria-busy="true" />}>
        <ConProveedor />
      </Suspense>
    </div>
  )
}

async function ConProveedor() {
  const proveedor = await obtenerProveedor()
  return <Libro proveedor={proveedor} />
}
