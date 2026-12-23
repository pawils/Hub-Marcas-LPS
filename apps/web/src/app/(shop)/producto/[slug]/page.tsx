import { ArrowLeft, MessageCircle, PackageCheck, Store } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { formatYmd } from '@/lib/pedidos/domain'
import { obtenerCatalogo } from '@/lib/tienda/api'
import { CATEGORIAS, maxCantidad, relacionados, RESERVA_CENTS } from '@/lib/tienda/domain'
import { enlaceWhatsapp, MARCA, soles } from '@/lib/tienda/marca'
import { BotonAgregar } from '../../_components/boton-agregar'
import { Precio } from '../../_components/precio'
import { Disponibilidad, TarjetaProducto } from '../../_components/tarjeta-producto'
import { Galeria } from './galeria'
import { VistaProducto } from '../../_components/analitica'

type Props = { params: Promise<{ slug: string }> }

/** Prerenderiza las fichas del catálogo actual; las nuevas se generan en su primera visita. */
export async function generateStaticParams() {
  const c = await obtenerCatalogo()
  const slugs = c.ok ? c.productos.map((p) => ({ slug: p.slug })) : []
  // Cache Components exige al menos uno; si el legacy no respondió en el build (en Railway la red
  // privada no existe durante el build), un marcador que responde 404 sin consultar el catálogo.
  // Las fichas reales se generan en su primera visita.
  return slugs.length ? slugs : [{ slug: SIN_CATALOGO }]
}

const SIN_CATALOGO = '__sin-catalogo__'

async function buscar(slug: string) {
  if (slug === SIN_CATALOGO) return { producto: null, todos: [] }
  const c = await obtenerCatalogo()
  return c.ok ? { producto: c.productos.find((p) => p.slug === slug.toLowerCase()) ?? null, todos: c.productos } : null
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const r = await buscar(slug)
  const p = r?.producto
  if (!p) return { title: 'Producto no encontrado', robots: { index: false } }
  const descripcion = (p.descripcion ?? `${p.nombre}, cerámica pintada a mano en Trujillo.`).slice(0, 160)
  return {
    title: p.nombre,
    description: descripcion,
    alternates: { canonical: `/producto/${p.slug}` },
    openGraph: { title: `${p.nombre} · ${soles(p.precioCents)}`, description: descripcion, url: `/producto/${p.slug}`, images: [{ url: p.imagenes[0], alt: p.nombre }] },
  }
}

/**
 * Sin <Suspense>: con generateStaticParams la ficha se resuelve antes de responder,
 * así un slug inexistente devuelve HTTP 404 real (no un 200 con noindex).
 */
export default async function Page({ params }: Props) {
  const { slug } = await params
  const r = await buscar(slug)
  if (!r)
    return (
      <p role="alert" className="mx-auto max-w-3xl px-4 py-16 text-center text-brand-muted">
        No pudimos cargar esta pieza en este momento. Intenta de nuevo en unos minutos.
      </p>
    )
  const p = r.producto
  if (!p) notFound()
  const otros = relacionados(r.todos, p)
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: p.nombre,
    description: p.descripcion ?? undefined,
    image: p.imagenes.map((src) => new URL(src, MARCA.url).toString()),
    sku: p.sku ?? undefined,
    brand: { '@type': 'Brand', name: MARCA.nombre },
    offers: {
      '@type': 'Offer',
      url: `${MARCA.url}/producto/${p.slug}`,
      priceCurrency: 'PEN',
      price: (p.precioCents / 100).toFixed(2),
      availability: p.agotado ? 'https://schema.org/OutOfStock' : p.preventa || p.aPedido ? 'https://schema.org/PreOrder' : 'https://schema.org/InStock',
    },
  }
  const detalles = [
    ['Medidas / capacidad', p.detalles.medidas],
    ['Color', p.detalles.color],
    ['Características', p.detalles.caracteristicas],
    ['Categoría', CATEGORIAS[p.categoria]],
    ['Colección', p.coleccion],
    ['SKU', p.sku],
  ].filter((d): d is [string, string] => Boolean(d[1]))

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <VistaProducto slug={p.slug} nombre={p.nombre} precioSoles={p.precioCents / 100} />
      <Link href="/#catalogo" className="inline-flex items-center gap-1 text-sm text-brand-muted hover:text-brand-terracota">
        <ArrowLeft aria-hidden="true" className="size-4" /> Catálogo
      </Link>
      <div className="mt-4 grid gap-8 lg:grid-cols-2">
        <Galeria imagenes={p.imagenes} nombre={p.nombre} />
        <div className="flex flex-col gap-4">
          {p.coleccion ? <p className="text-xs font-semibold uppercase tracking-wider text-brand-muted">{p.coleccion}</p> : null}
          <h1 className="font-serif text-3xl leading-tight text-brand-ink md:text-4xl">{p.nombre}</h1>
          <Precio cents={p.precioCents} regularCents={p.precioRegularCents} grande />
          <Disponibilidad p={p} />
          {p.preventa ? (
            <p className="rounded-2xl bg-brand-terracota/10 p-4 text-sm text-brand-ink">
              <strong>Pieza en preventa</strong>
              {p.fechaEntrega ? `, entrega estimada: ${formatYmd(p.fechaEntrega)}` : ', te confirmamos la fecha de entrega'}. Al pagar puedes abonar el 100 % o, si
              prefieres, reservarla con {soles(Math.min(RESERVA_CENTS, p.precioCents))} y pagar el saldo antes de que la preparemos para envío o recojo.
            </p>
          ) : null}
          <div className="flex flex-col gap-2 sm:max-w-sm">
            <BotonAgregar agotado={p.agotado} producto={{ slug: p.slug, sku: p.sku, nombre: p.nombre, precioCents: p.precioCents, preventa: p.preventa, imagen: p.imagenes[0], max: maxCantidad(p) }} />
            <a
              href={enlaceWhatsapp(`Hola Artesanitas, tengo una consulta sobre ${p.nombre}${p.sku ? ` (SKU ${p.sku})` : ''}`)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-brand-beige text-sm text-brand-ink hover:border-brand-terracota"
            >
              <MessageCircle aria-hidden="true" className="size-4" /> Consultar por WhatsApp
            </a>
          </div>
          <ul className="grid gap-2 text-sm text-brand-muted sm:grid-cols-2">
            <li className="flex items-start gap-2">
              <PackageCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand-terracota" /> Envío a todo el Perú con Shalom (pago en destino)
            </li>
            <li className="flex items-start gap-2">
              <Store aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand-terracota" /> Recojo gratis en el taller de Trujillo
            </li>
          </ul>
          {p.descripcion ? <p className="leading-relaxed whitespace-pre-line text-brand-ink">{p.descripcion}</p> : null}
          {detalles.length ? (
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-2xl bg-white p-4 text-sm">
              {detalles.map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="text-brand-muted">{k}</dt>
                  <dd className="text-brand-ink">{v}</dd>
                </div>
              ))}
            </dl>
          ) : null}
        </div>
      </div>
      {otros.length ? (
        <section aria-labelledby="relacionados" className="mt-14">
          <h2 id="relacionados" className="font-serif text-2xl text-brand-ink">
            También te puede gustar
          </h2>
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
            {otros.map((o) => (
              <li key={o.id} className="flex">
                <TarjetaProducto p={o} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
