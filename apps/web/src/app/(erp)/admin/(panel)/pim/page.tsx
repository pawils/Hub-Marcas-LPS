import { Plus } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { requireAuth } from '@/lib/auth/dal'
import { formatSoles, paginar } from '@/lib/pedidos/domain'
import { listProductosPim } from '@/lib/pim/api'
import { CHEQUEOS, coleccionesDisponibles, filtrarPim, resumirPim, toItemPim } from '@/lib/pim/domain'
import { PIM_PAGE_SIZE, parseFiltrosPim, pimQuery, type FiltrosPimUrl } from '@/lib/pim/filters'
import { ModuleHeader } from '../../_components/module-header'
import { Badge, EmptyState, Pagination, StatCard } from '../../_components/ui'
import { PimFiltros } from './_components/pim-filtros'

export const metadata: Metadata = { title: 'Catálogo PIM' }

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  // Cada página valida la sesión: el layout se renderiza en paralelo y no protege a la página.
  await requireAuth()
  const filtros = parseFiltrosPim(await searchParams)
  return (
    <>
      <ModuleHeader
        title="Catálogo PIM"
        description="Fichas de producto: textos, precios, ofertas, clasificación, fotos y preventa."
        actions={
          <Link href="/admin/pim/nuevo" className="inline-flex h-9 items-center gap-1.5 rounded bg-primary px-3 text-label-lg text-on-primary hover:bg-primary-container">
            <Plus aria-hidden="true" className="size-4" /> Nuevo producto
          </Link>
        }
      />
      <Suspense key={pimQuery(filtros)} fallback={<div className="h-96 animate-pulse rounded-md bg-surface-container" aria-busy="true" />}>
        <Resultados filtros={filtros} />
      </Suspense>
    </>
  )
}

function Completitud({ pct }: { pct: number }) {
  const tone = pct === 100 ? 'bg-success' : pct >= 60 ? 'bg-warning' : 'bg-error'
  return (
    <span className="flex items-center gap-2">
      <meter min={0} max={100} value={pct} aria-label={`Ficha completa al ${pct}%`} className="sr-only" />
      <span aria-hidden="true" className="h-1.5 w-16 overflow-hidden rounded-full bg-surface-container">
        <span className={`block h-full ${tone} ${['w-0', 'w-1/6', 'w-2/6', 'w-3/6', 'w-4/6', 'w-5/6', 'w-full'][Math.round(pct / (100 / 6))]}`} />
      </span>
      <span className="tabular-nums text-on-surface-variant">{pct}%</span>
    </span>
  )
}

async function Resultados({ filtros }: { filtros: FiltrosPimUrl }) {
  const auth = await requireAuth()
  const items = (await listProductosPim(auth)).map(toItemPim)
  const resumen = resumirPim(items)
  const pagina = paginar(filtrarPim(items, filtros), filtros.page, PIM_PAGE_SIZE)
  const etiqueta = Object.fromEntries(CHEQUEOS.map((c) => [c.id, c.label]))

  return (
    <div className="flex flex-col gap-4">
      <section aria-label="Resumen" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Productos publicados" value={String(resumen.activos)} hint={`${resumen.inactivos} ocultos de la tienda`} />
        <StatCard
          label="Calidad del catálogo"
          value={`${resumen.completitudPromedio}%`}
          hint={resumen.completos === 1 ? "1 ficha completa" : `${resumen.completos} fichas completas`}
          tone={resumen.completitudPromedio >= 80 ? 'success' : 'warning'}
        />
        <StatCard label="Sin costo" value={String(resumen.sinCosto)} hint="Sin costo no hay margen real en BI" tone={resumen.sinCosto ? 'warning' : 'success'} />
        <StatCard label="Sin foto / descripción" value={`${resumen.sinFoto} / ${resumen.sinDescripcion}`} hint="Fichas que venden menos" tone={resumen.sinFoto ? 'error' : 'neutral'} />
      </section>

      <PimFiltros filtros={filtros} colecciones={coleccionesDisponibles(items)} />

      {pagina.items.length === 0 ? (
        <EmptyState title="No hay productos con estos filtros" />
      ) : (
        <div className="overflow-x-auto rounded-md border border-outline-variant bg-surface-lowest">
          <table className="w-full min-w-[820px] text-left text-body-sm">
            <thead className="bg-surface-low text-label-md uppercase text-on-surface-variant">
              <tr>
                <th scope="col" className="px-3 py-2">Producto</th>
                <th scope="col" className="px-3 py-2">SKU</th>
                <th scope="col" className="px-3 py-2 text-right">Precio</th>
                <th scope="col" className="px-3 py-2">Estado</th>
                <th scope="col" className="px-3 py-2">Ficha</th>
                <th scope="col" className="px-3 py-2">Pendiente</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {pagina.items.map((i) => (
                <tr key={i.id} className="hover:bg-surface-low">
                  <td className="px-3 py-2">
                    <Link href={`/admin/pim/${i.id}`} className="flex items-center gap-3">
                      {i.imagen ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={i.imagen} alt="" width={40} height={40} loading="lazy" className="size-10 shrink-0 rounded border border-outline-variant object-cover" />
                      ) : (
                        <span className="size-10 shrink-0 rounded bg-surface-container" />
                      )}
                      <span className="min-w-0">
                        <span className="block text-primary hover:underline">{i.nombre}</span>
                        <span className="block text-on-surface-variant">{[i.linea, i.coleccion].filter(Boolean).join(' · ') || '—'}</span>
                      </span>
                    </Link>
                  </td>
                  <td className="px-3 py-2 font-mono text-on-surface-variant">{i.sku ?? '—'}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                    {i.ofertaCents !== null ? (
                      <>
                        <span className="block text-on-surface">{formatSoles(i.ofertaCents)}</span>
                        <s className="block text-on-surface-variant">{formatSoles(i.precioCents)}</s>
                      </>
                    ) : (
                      formatSoles(i.precioCents)
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <span className="flex flex-wrap gap-1">
                      <Badge tone={i.activo ? 'success' : 'neutral'}>{i.activo ? 'Publicado' : 'Oculto'}</Badge>
                      {i.preventa ? <Badge tone="info">Preventa</Badge> : null}
                      {i.ofertaCents !== null ? <Badge tone="warning">Oferta</Badge> : null}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <Completitud pct={i.completitud} />
                  </td>
                  <td className="max-w-56 px-3 py-2 text-on-surface-variant">
                    <span className="line-clamp-2">{i.faltantes.length ? i.faltantes.map((f) => etiqueta[f]).join(' · ') : '—'}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pagination
        page={pagina.page}
        pageCount={pagina.pageCount}
        from={pagina.from}
        to={pagina.to}
        total={pagina.total}
        hrefFor={(page) => `/admin/pim${pimQuery({ ...filtros, page })}`}
      />
    </div>
  )
}
