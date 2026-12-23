import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { requireAuth } from '@/lib/auth/dal'
import { listProductosInventario } from '@/lib/inventario/api'
import { ESTADO_STOCK_INFO, filtrarInventario, lineasDisponibles, resumirInventario, toItem } from '@/lib/inventario/domain'
import { INVENTARIO_PAGE_SIZE, inventarioQuery, parseFiltrosInventario, type FiltrosInventarioUrl } from '@/lib/inventario/filters'
import { formatSoles, paginar } from '@/lib/pedidos/domain'
import { ModuleHeader } from '../../_components/module-header'
import { Badge, EmptyState, Pagination, StatCard } from '../../_components/ui'
import { InventarioFiltros } from './_components/inventario-filtros'

export const metadata: Metadata = { title: 'Inventario & WMS' }

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  // Cada página valida la sesión: el layout se renderiza en paralelo y no protege a la página.
  await requireAuth()
  const filtros = parseFiltrosInventario(await searchParams)
  return (
    <>
      <ModuleHeader title="Inventario & WMS" description="Stock por SKU, valorización, quiebres y kardex por producto." />
      <Suspense key={inventarioQuery(filtros)} fallback={<div className="h-96 animate-pulse rounded-md bg-surface-container" aria-busy="true" />}>
        <Resultados filtros={filtros} />
      </Suspense>
    </>
  )
}

async function Resultados({ filtros }: { filtros: FiltrosInventarioUrl }) {
  const auth = await requireAuth()
  const items = (await listProductosInventario(auth)).map(toItem)
  const resumen = resumirInventario(items)
  const filtrados = filtrarInventario(items, filtros)
  const pagina = paginar(filtrados, filtros.page, INVENTARIO_PAGE_SIZE)

  return (
    <div className="flex flex-col gap-4">
      <section aria-label="Resumen" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="SKUs activos" value={String(resumen.skusActivos)} hint={`${resumen.unidades} unidades en stock`} />
        <StatCard label="Valor a precio de venta" value={formatSoles(resumen.valorVentaCents)} hint="Stock × precio vigente" tone="primary" />
        <StatCard
          label="Valor a costo"
          value={formatSoles(resumen.valorCostoCents)}
          hint={resumen.sinCosto > 0 ? `Incompleto: ${resumen.sinCosto} SKUs sin costo` : 'Todos los SKUs con costo'}
          tone={resumen.sinCosto > 0 ? 'warning' : 'success'}
        />
        <StatCard
          label="Quiebres"
          value={String(resumen.agotados + resumen.bajoMinimo)}
          hint={`${resumen.agotados} agotados · ${resumen.bajoMinimo} bajo mínimo`}
          tone={resumen.agotados + resumen.bajoMinimo > 0 ? 'error' : 'neutral'}
        />
      </section>

      <InventarioFiltros filtros={filtros} lineas={lineasDisponibles(items)} />

      {pagina.items.length === 0 ? (
        <EmptyState title="No hay productos con estos filtros" />
      ) : (
        <div className="overflow-x-auto rounded-md border border-outline-variant bg-surface-lowest">
          <table className="w-full min-w-[880px] text-left text-body-sm">
            <thead className="bg-surface-low text-label-md uppercase text-on-surface-variant">
              <tr>
                <th scope="col" className="px-3 py-2">Producto</th>
                <th scope="col" className="px-3 py-2">SKU / EAN</th>
                <th scope="col" className="px-3 py-2 text-right">Stock</th>
                <th scope="col" className="px-3 py-2">Estado</th>
                <th scope="col" className="px-3 py-2 text-right">Costo</th>
                <th scope="col" className="px-3 py-2 text-right">Precio</th>
                <th scope="col" className="px-3 py-2 text-right">Margen</th>
                <th scope="col" className="px-3 py-2 text-right">Valor venta</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {pagina.items.map((i) => (
                <tr key={i.id} className="hover:bg-surface-low">
                  <td className="px-3 py-2">
                    <Link href={`/admin/inventario/${i.id}`} className="flex items-center gap-3">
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
                  <td className="px-3 py-2 font-mono text-on-surface-variant">
                    <span className="block text-on-surface">{i.sku ?? '—'}</span>
                    <span className="block">{i.ean ?? ''}</span>
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    <span className="text-label-lg text-on-surface">{i.stock}</span>
                    <span className="block text-on-surface-variant">mín. {i.minimo}</span>
                  </td>
                  <td className="px-3 py-2">
                    <Badge tone={ESTADO_STOCK_INFO[i.estado].tone}>{ESTADO_STOCK_INFO[i.estado].label}</Badge>
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{i.costoCents !== null ? formatSoles(i.costoCents) : <span className="text-on-warning-container">Sin costo</span>}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatSoles(i.precioCents)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{i.margenPct !== null ? `${i.margenPct}%` : '—'}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatSoles(i.valorVentaCents)}</td>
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
        hrefFor={(page) => `/admin/inventario${inventarioQuery({ ...filtros, page })}`}
      />
    </div>
  )
}
