import type { Metadata } from 'next'
import { Suspense } from 'react'
import { obtenerCatalogo, obtenerConfigCheckout } from '@/lib/tienda/api'
import { aProductoCheckout } from '@/lib/tienda/checkout'
import { CheckoutForm, type RetornoMp } from './_components/checkout-form'

export const metadata: Metadata = { title: 'Pagar mi pedido', robots: { index: false } }

type SP = Promise<Record<string, string | string[] | undefined>>

export default function CheckoutPage({ searchParams }: { searchParams: SP }) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="font-serif text-3xl text-brand-ink md:text-4xl">Pagar mi pedido</h1>
      <Suspense fallback={<div className="mt-6 h-96 animate-pulse rounded-3xl bg-brand-sand" aria-busy="true" aria-label="Cargando checkout" />}>
        <Checkout searchParams={searchParams} />
      </Suspense>
    </div>
  )
}

/** Retorno de Mercado Pago: /checkout?codigo=XXX&mp=approved|pending|failure (back_urls del legacy). */
function leerRetornoMp(sp: Awaited<SP>): RetornoMp | null {
  const codigo = typeof sp.codigo === 'string' ? sp.codigo.trim() : ''
  const mp = sp.mp
  if (!/^[A-Z0-9-]{4,40}$/i.test(codigo) || (mp !== 'approved' && mp !== 'pending' && mp !== 'failure')) return null
  return { codigo, estado: mp }
}

async function Checkout({ searchParams }: { searchParams: SP }) {
  const [catalogo, config, sp] = await Promise.all([obtenerCatalogo(), obtenerConfigCheckout(), searchParams])
  if (!catalogo.ok)
    return (
      <p role="alert" className="mt-6 rounded-2xl bg-white p-6 text-brand-muted">
        No pudimos cargar el checkout en este momento. Tu carrito sigue guardado: intenta de nuevo en unos minutos o escríbenos por WhatsApp.
      </p>
    )
  return <CheckoutForm productos={catalogo.productos.map(aProductoCheckout)} mpHabilitado={config.mpHabilitado} retornoMp={leerRetornoMp(sp)} />
}
