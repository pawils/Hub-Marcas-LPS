import { Brush, ShieldCheck, Truck, X } from 'lucide-react'
import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { Suspense } from 'react'
import { obtenerCatalogo } from '@/lib/tienda/api'
import { CATEGORIAS, facetas, filtrarCatalogo, ORDENES, RANGOS_PRECIO, type FiltrosCatalogo, type Orden } from '@/lib/tienda/domain'
import { catalogoHref, parseFiltrosCatalogo } from '@/lib/tienda/filters'
import { MARCA } from '@/lib/tienda/marca'
import { AnclasAntiguas } from './_components/anclas-antiguas'
import { CatalogoOrden } from './_components/catalogo-orden'
import { TarjetaProducto } from './_components/tarjeta-producto'

/** Los filtros (?categoria=…) son vistas de la misma página: una sola URL canónica. */
export const metadata: Metadata = { alternates: { canonical: '/' } }

/** Datos de negocio para buscadores (tienda con taller en Trujillo). */
const TIENDA_LD = {
  '@context': 'https://schema.org',
  '@type': 'Store',
  name: MARCA.nombre,
  description: 'Cerámica artesanal pintada a mano: tazas, sets y talleres en Trujillo, con envíos a todo el Perú.',
  url: MARCA.url,
  logo: `${MARCA.url}${MARCA.logo}`,
  image: `${MARCA.url}${MARCA.logo}`,
  telephone: `+${MARCA.whatsapp}`,
  email: MARCA.email,
  sameAs: [MARCA.instagram],
  address: { '@type': 'PostalAddress', addressLocality: 'Trujillo', addressRegion: 'La Libertad', addressCountry: 'PE' },
  areaServed: 'PE',
  currenciesAccepted: 'PEN',
  paymentAccepted: 'Yape, Plin',
}

export default function HomePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <>
      <AnclasAntiguas />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(TIENDA_LD).replace(/</g, '\\u003c') }} />
      <section className="relative isolate overflow-hidden">
        <Image src="/imagenes/Artesanitas/Fotos/tetera_corazon_2.jpeg" alt="" fill priority sizes="100vw" className="-z-10 object-cover" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-brand-ink/80 via-brand-ink/50 to-transparent" />
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 md:py-28">
          <h1 className="max-w-xl font-serif text-4xl leading-tight text-white md:text-6xl">
            Piezas únicas con <em className="text-brand-beige">alma de artista</em>
          </h1>
          <p className="mt-4 max-w-md text-lg text-white/90">Tazas, sets y cerámica pintada a mano en nuestro taller de Trujillo.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#catalogo" className="inline-flex h-12 items-center rounded-full bg-brand-terracota px-6 text-sm font-semibold text-white hover:bg-white hover:text-brand-ink">
              Ver el catálogo
            </a>
            <a href="/talleres" className="inline-flex h-12 items-center rounded-full border border-white/70 px-6 text-sm font-semibold text-white hover:bg-white/10">
              Talleres de cerámica
            </a>
          </div>
        </div>
      </section>

      <ul className="mx-auto grid max-w-7xl gap-4 px-4 py-6 text-sm sm:grid-cols-3 sm:px-6">
        {[
          { icon: Brush, t: 'Hecho a mano', d: 'Cada pieza se modela y pinta en el taller.' },
          { icon: Truck, t: 'Envíos a todo el Perú', d: 'Shalom (pago en destino) o recojo gratis en Trujillo.' },
          { icon: ShieldCheck, t: 'Paga seguro', d: 'Yape o Plin al instante; te confirmamos por WhatsApp.' },
        ].map(({ icon: Icon, t, d }) => (
          <li key={t} className="flex items-start gap-3 rounded-2xl bg-white/70 p-4">
            <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-brand-terracota" />
            <span>
              <span className="block font-semibold text-brand-ink">{t}</span>
              <span className="text-brand-muted">{d}</span>
            </span>
          </li>
        ))}
      </ul>

      <section id="catalogo" aria-labelledby="catalogo-titulo" className="mx-auto max-w-7xl scroll-mt-28 px-4 py-8 sm:px-6">
        <h2 id="catalogo-titulo" className="font-serif text-3xl text-brand-ink md:text-4xl">
          Nuestra colección
        </h2>
        <Suspense fallback={<CatalogoCargando />}>
          <Catalogo searchParams={searchParams} />
        </Suspense>
      </section>
    </>
  )
}

function CatalogoCargando() {
  return (
    <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4" aria-busy="true" aria-label="Cargando catálogo">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="aspect-[3/5] animate-pulse rounded-3xl bg-brand-sand" />
      ))}
    </div>
  )
}

async function Catalogo({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [catalogo, sp] = await Promise.all([obtenerCatalogo(), searchParams])
  if (!catalogo.ok)
    return (
      <p role="alert" className="mt-6 rounded-2xl bg-white p-6 text-brand-muted">
        No pudimos cargar el catálogo en este momento. Intenta de nuevo en unos minutos o escríbenos por WhatsApp.
      </p>
    )
  const f = parseFiltrosCatalogo(sp)
  const lista = filtrarCatalogo(catalogo.productos, f)
  const fx = facetas(catalogo.productos, f)
  const colecciones = [...fx.colecciones].sort((a, b) => b[1] - a[1])
  const activos = (['q', 'categoria', 'coleccion', 'entrega', 'precio'] as const).filter((k) => f[k])

  const opcion = (cambio: Partial<FiltrosCatalogo>, label: string, n: number | undefined, activo: boolean) => (
    <li key={label}>
      <Link
        href={catalogoHref(activo ? { ...f, ...Object.fromEntries(Object.keys(cambio).map((k) => [k, undefined])) } : { ...f, ...cambio })}
        scroll={false}
        aria-current={activo ? 'true' : undefined}
        className="flex items-center justify-between rounded-lg px-2 py-1.5 text-brand-ink hover:bg-white aria-[current=true]:bg-brand-ink aria-[current=true]:text-brand-cream"
      >
        <span>{label}</span>
        <span className="text-xs tabular-nums opacity-70">{n ?? 0}</span>
      </Link>
    </li>
  )

  const filtros = (
    <>
      <details open className="group">
        <summary className="cursor-pointer font-semibold text-brand-ink">Disponibilidad</summary>
        <ul className="mt-2 space-y-0.5">
          {opcion({ entrega: 'stock' }, 'En stock · envío inmediato', fx.entrega.get('stock'), f.entrega === 'stock')}
          {opcion({ entrega: 'preventa' }, 'Preventa', fx.entrega.get('preventa'), f.entrega === 'preventa')}
        </ul>
      </details>
      <details open>
        <summary className="cursor-pointer font-semibold text-brand-ink">Categoría</summary>
        <ul className="mt-2 space-y-0.5">{(Object.entries(CATEGORIAS) as [keyof typeof CATEGORIAS, string][]).map(([k, label]) => opcion({ categoria: k }, label, fx.categorias.get(k), f.categoria === k))}</ul>
      </details>
      <details open>
        <summary className="cursor-pointer font-semibold text-brand-ink">Colección</summary>
        <ul className="mt-2 space-y-0.5">{colecciones.map(([c, n]) => opcion({ coleccion: c }, c.replace(/^Colección /, ''), n, f.coleccion === c))}</ul>
      </details>
      <details open>
        <summary className="cursor-pointer font-semibold text-brand-ink">Precio</summary>
        <ul className="mt-2 space-y-0.5">{(Object.entries(RANGOS_PRECIO) as [keyof typeof RANGOS_PRECIO, { label: string }][]).map(([k, r]) => opcion({ precio: k }, r.label, fx.precios.get(k), f.precio === k))}</ul>
      </details>
    </>
  )

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[15rem_1fr]">
      <aside aria-label="Filtros" className="text-sm lg:sticky lg:top-32 lg:self-start">
        {/* Móvil: plegado para que los productos queden a la vista. */}
        <details className="rounded-2xl bg-white/70 p-4 lg:hidden">
          <summary className="cursor-pointer font-semibold text-brand-ink">Filtrar{activos.length ? ` (${activos.length})` : ''}</summary>
          <div className="mt-4 flex flex-col gap-5">{filtros}</div>
        </details>
        <div className="hidden flex-col gap-5 lg:flex">{filtros}</div>
      </aside>

      <div className="min-w-0">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-brand-muted" aria-live="polite">
            {lista.length} {lista.length === 1 ? 'pieza' : 'piezas'}
            {f.q ? ` para “${f.q}”` : ''}
          </p>
          <CatalogoOrden valor={(f.orden ?? 'recomendados') as Orden} />
        </div>
        {activos.length ? (
          <ul className="mb-4 flex flex-wrap gap-2" aria-label="Filtros activos">
            {activos.map((k) => (
              <li key={k}>
                <Link href={catalogoHref({ ...f, [k]: undefined })} scroll={false} className="inline-flex items-center gap-1 rounded-full bg-brand-sand px-3 py-1 text-xs text-brand-ink hover:bg-brand-beige">
                  {k === 'categoria' && f.categoria ? CATEGORIAS[f.categoria] : k === 'precio' && f.precio ? RANGOS_PRECIO[f.precio].label : k === 'entrega' ? (f.entrega === 'stock' ? 'En stock' : 'Preventa') : String(f[k])}
                  <X aria-hidden="true" className="size-3" />
                  <span className="sr-only">(quitar filtro)</span>
                </Link>
              </li>
            ))}
            <li>
              <Link href={catalogoHref({ orden: f.orden })} scroll={false} className="inline-flex px-2 py-1 text-xs text-brand-terracota underline">
                Limpiar todo
              </Link>
            </li>
          </ul>
        ) : null}
        {lista.length ? (
          <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
            {lista.map((p, i) => (
              <li key={p.id} className="flex">
                <TarjetaProducto p={p} prioridad={i < 4} />
              </li>
            ))}
          </ul>
        ) : (
          <div className="rounded-3xl bg-white p-8 text-center">
            <p className="font-serif text-xl text-brand-ink">No encontramos piezas con estos filtros</p>
            <Link href={catalogoHref({})} scroll={false} className="mt-3 inline-block text-sm text-brand-terracota underline">
              Ver todo el catálogo
            </Link>
          </div>
        )}
        <p className="sr-only">Orden actual: {ORDENES[(f.orden ?? 'recomendados') as Orden]}</p>
      </div>
    </div>
  )
}
