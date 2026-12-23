import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { obtenerTalleres } from '@/lib/tienda/api'
import { enlaceWhatsapp } from '@/lib/tienda/marca'
import { FormInscripcion } from './_components/form-inscripcion'

export const metadata: Metadata = {
  title: 'Inscríbete a un taller',
  description: 'Separa tu cupo en los talleres de cerámica de Artesanitas en Trujillo. Pago por Yape o Plin.',
  alternates: { canonical: '/inscripcion' },
}

type SP = Promise<Record<string, string | string[] | undefined>>

export default function InscripcionPage({ searchParams }: { searchParams: SP }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <Link href="/talleres" className="text-sm text-brand-muted hover:text-brand-terracota">
        ← Talleres y cumpleaños
      </Link>
      <h1 className="mt-2 font-serif text-3xl text-brand-ink md:text-4xl">Inscríbete a un taller</h1>
      <p className="mt-2 text-brand-muted">Completa tus datos, paga por Yape o Plin y adjunta la captura. Te confirmamos tu cupo por WhatsApp.</p>
      <Suspense fallback={<div className="mt-6 h-96 animate-pulse rounded-3xl bg-brand-sand" aria-busy="true" />}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </div>
  )
}

async function Contenido({ searchParams }: { searchParams: SP }) {
  const [r, sp] = await Promise.all([obtenerTalleres(), searchParams])
  if (!r.ok || !r.talleres.length)
    return (
      <div className="mt-6 rounded-3xl bg-white p-6">
        <p className="font-semibold text-brand-ink">{r.ok ? 'Por ahora no hay talleres con inscripciones abiertas.' : 'No pudimos cargar los talleres en este momento.'}</p>
        <p className="mt-1 text-sm text-brand-muted">Escríbenos y te avisamos de las próximas fechas.</p>
        <a
          href={enlaceWhatsapp('Hola Artesanitas, quiero inscribirme en un taller.')}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-flex h-11 items-center rounded-full bg-brand-ink px-5 text-sm font-semibold text-brand-cream hover:bg-brand-terracota"
        >
          Escribir por WhatsApp
        </a>
      </div>
    )
  const pedido = Number(Array.isArray(sp.taller) ? sp.taller[0] : sp.taller)
  const inicial = r.talleres.some((t) => t.id === pedido) ? pedido : r.talleres.length === 1 ? r.talleres[0].id : null
  return <FormInscripcion talleres={r.talleres} inicial={inicial} />
}
