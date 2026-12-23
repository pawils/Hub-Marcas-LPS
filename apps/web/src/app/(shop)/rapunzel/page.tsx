import { Clock, CreditCard, Store, Truck } from 'lucide-react'
import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { Suspense } from 'react'
import { obtenerCatalogo } from '@/lib/tienda/api'
import { esRapunzel, filtrarRapunzel, parseVistaRapunzel, VISTAS_RAPUNZEL, type VistaRapunzel } from '@/lib/tienda/experiencias'
import { TarjetaProducto } from '../_components/tarjeta-producto'
import { PixelVista } from '../_components/meta-pixel'

const FOTO = '/imagenes/Artesanitas/Fotos/Taza_Rapunzel_Morada_con_plato_1.jpeg'

export const metadata: Metadata = {
  title: 'Colección Rapunzel · Tazas pintadas a mano',
  description: 'Tazas de cerámica artesanal de la Colección Rapunzel, pintadas a mano en Trujillo, con o sin platito. Envíos a todo el Perú.',
  alternates: { canonical: '/rapunzel' },
  openGraph: { title: 'Colección Rapunzel · Artesanitas Perú', url: '/rapunzel', images: [FOTO] },
}

type SP = Promise<Record<string, string | string[] | undefined>>

export default function RapunzelPage({ searchParams }: { searchParams: SP }) {
  return (
    <>
      <PixelVista general datos={{ content_name: 'Colección Rapunzel', content_category: 'Tazas Artesanales' }} />
      <section className="bg-gradient-to-b from-brand-sand/70 to-brand-cream">
        <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-10 sm:px-6 md:grid-cols-2 md:py-14">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-brand-terracota">Más vendida · Hecha a mano en Perú</p>
            <h1 className="mt-2 font-serif text-4xl leading-tight text-brand-ink md:text-6xl">Colección Rapunzel</h1>
            <p className="mt-4 max-w-md text-lg text-brand-muted">
              Tazas de cerámica esmaltada de 12 oz (350 ml), pintadas a mano en tonos morado y palo rosa, con o sin platito.
            </p>
            <a href="#modelos" className="mt-8 inline-flex h-12 items-center rounded-full bg-brand-terracota px-6 text-sm font-semibold text-white hover:bg-brand-ink">
              Elegir mi taza
            </a>
          </div>
          <div className="relative aspect-square overflow-hidden rounded-[2rem] bg-white">
            <Image src={FOTO} alt="Taza Rapunzel morada con su platito" fill priority sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />
          </div>
        </div>
      </section>

      <section id="modelos" aria-labelledby="modelos-titulo" className="mx-auto max-w-7xl scroll-mt-28 px-4 py-10 sm:px-6">
        <h2 id="modelos-titulo" className="font-serif text-3xl text-brand-ink">
          Elige tu modelo
        </h2>
        <Suspense fallback={<div className="mt-6 h-96 animate-pulse rounded-3xl bg-brand-sand" aria-busy="true" />}>
          <Modelos searchParams={searchParams} />
        </Suspense>
      </section>

      <section aria-label="Entrega y pago" className="mx-auto max-w-7xl px-4 pb-14 sm:px-6">
        <ul className="grid gap-4 text-sm md:grid-cols-3">
          <li className="flex gap-3 rounded-2xl bg-white p-4">
            <Store aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-brand-terracota" />
            <span>
              <span className="block font-semibold text-brand-ink">Recojo gratis en Trujillo</span>
              <span className="flex gap-1 text-brand-muted">
                <Clock aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" /> 9:30 a. m. – 1:00 p. m. y 3:00 – 7:00 p. m.
              </span>
            </span>
          </li>
          <li className="flex gap-3 rounded-2xl bg-white p-4">
            <Truck aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-brand-terracota" />
            <span>
              <span className="block font-semibold text-brand-ink">Envíos a provincia</span>
              <span className="text-brand-muted">Shalom en unos 2 días hábiles. Solo cobramos tus piezas; el flete se paga en destino.</span>
            </span>
          </li>
          <li className="flex gap-3 rounded-2xl bg-white p-4">
            <CreditCard aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-brand-terracota" />
            <span>
              <span className="block font-semibold text-brand-ink">Paga con Yape o Plin</span>
              <span className="text-brand-muted">Te confirmamos por WhatsApp y sigues tu pedido en línea.</span>
            </span>
          </li>
        </ul>
      </section>
    </>
  )
}

async function Modelos({ searchParams }: { searchParams: SP }) {
  const [catalogo, sp] = await Promise.all([obtenerCatalogo(), searchParams])
  if (!catalogo.ok)
    return (
      <p role="alert" className="mt-6 rounded-2xl bg-white p-6 text-brand-muted">
        No pudimos cargar la colección en este momento. Intenta de nuevo en unos minutos o escríbenos por WhatsApp.
      </p>
    )
  const todos = catalogo.productos.filter(esRapunzel)
  const vista = parseVistaRapunzel(sp.ver)
  const lista = filtrarRapunzel(todos, vista)
  const conteo = (v: VistaRapunzel) => filtrarRapunzel(todos, v).length
  return (
    <>
      <nav aria-label="Filtrar modelos" className="mt-4 -mx-4 overflow-x-auto px-4">
        <ul className="flex gap-2">
          {(Object.entries(VISTAS_RAPUNZEL) as [VistaRapunzel, string][]).map(([v, label]) => (
            <li key={v}>
              <Link
                href={v === 'todos' ? '/rapunzel#modelos' : `/rapunzel?ver=${v}#modelos`}
                scroll={false}
                aria-current={vista === v ? 'page' : undefined}
                className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full border border-brand-beige bg-white px-4 text-sm text-brand-ink hover:border-brand-terracota aria-[current=page]:border-brand-ink aria-[current=page]:bg-brand-ink aria-[current=page]:text-brand-cream"
              >
                {label} <span className="tabular-nums opacity-70">{conteo(v)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {lista.length ? (
        <ul className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
          {lista.map((p, i) => (
            <li key={p.slug} className="flex">
              <TarjetaProducto p={p} prioridad={i < 4} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-6 rounded-2xl bg-white p-6 text-brand-muted">No hay modelos con este filtro ahora. Mira todos los modelos o escríbenos por WhatsApp.</p>
      )}
    </>
  )
}
