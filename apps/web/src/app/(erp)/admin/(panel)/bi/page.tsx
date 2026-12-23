import { CircleAlert, Download } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { requireAuth } from '@/lib/auth/dal'
import { cargarBi } from '@/lib/bi/api'
import { PERIODO_LABEL, PERIODOS, type Grupo, type ProductoVendido } from '@/lib/bi/domain'
import { biQuery, parseFiltrosBi, type FiltrosBi } from '@/lib/bi/filters'
import { formatSoles, formatYmd } from '@/lib/pedidos/domain'
import { ModuleHeader } from '../../_components/module-header'
import { EmptyState, StatCard } from '../../_components/ui'
import { VentasChart } from '../_components/ventas-chart'

export const metadata: Metadata = { title: 'BI & Rentabilidad' }

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  // Cada página valida la sesión: el layout se renderiza en paralelo y no protege a la página.
  await requireAuth()
  const filtros = parseFiltrosBi(await searchParams)
  return (
    <>
      <ModuleHeader
        title="BI & Rentabilidad"
        description="Ventas, margen bruto por línea, colección y producto. El margen usa solo ventas con costo de artesano registrado."
        actions={
          // Descarga de un archivo (Route Handler), no una página.
          <a href={`/admin/bi/exportar${biQuery({ periodo: filtros.periodo })}`} download className="inline-flex h-9 items-center gap-1.5 rounded border border-outline-variant bg-surface-lowest px-3 text-label-lg text-primary hover:bg-surface-low">
            <Download aria-hidden="true" className="size-4" /> Reporte de ventas (Excel)
          </a>
        }
      />
      <nav aria-label="Período" className="flex flex-wrap gap-1.5">
        {PERIODOS.map((p) => (
          <Link
            key={p}
            href={`/admin/bi${biQuery({ ...filtros, periodo: p })}`}
            aria-current={p === filtros.periodo ? 'page' : undefined}
            scroll={false}
            className="inline-flex h-8 items-center rounded-full border border-outline-variant px-3 text-label-md text-on-surface hover:bg-surface-low aria-[current=page]:border-primary aria-[current=page]:bg-primary aria-[current=page]:text-on-primary"
          >
            {PERIODO_LABEL[p]}
          </Link>
        ))}
      </nav>
      <Suspense key={biQuery(filtros)} fallback={<div className="h-96 animate-pulse rounded-md bg-surface-container" aria-busy="true" />}>
        <Tablero filtros={filtros} />
      </Suspense>
    </>
  )
}

const pct = (n: number | null) => (n === null ? '—' : `${n.toLocaleString('es-PE', { maximumFractionDigits: 1 })}%`)

function Margen({ r }: { r: { margenPct: number | null; coberturaPct: number | null } }) {
  if (r.margenPct === null) return <span className="text-on-surface-variant">Sin costo</span>
  const tono = r.margenPct < 30 ? 'text-error' : r.margenPct < 45 ? 'text-warning' : 'text-on-surface'
  return (
    <span className="whitespace-nowrap">
      <span className={`font-medium tabular-nums ${tono}`}>{pct(r.margenPct)}</span>
      {r.coberturaPct !== null && r.coberturaPct < 100 ? <span className="block text-body-sm text-on-surface-variant">sobre {r.coberturaPct}% de ventas</span> : null}
    </span>
  )
}

async function Tablero({ filtros }: { filtros: FiltrosBi }) {
  const auth = await requireAuth()
  const bi = await cargarBi(auth, filtros.periodo, filtros.agrupar)
  const { resumen: r } = bi
  const rangoTexto = bi.rango.desde ? `${formatYmd(bi.rango.desde)} – ${formatYmd(bi.rango.hasta)}` : 'Desde el inicio'
  const variacion =
    r.variacionPct === null ? (bi.anterior ? 'Sin ventas en el período anterior' : rangoTexto) : `${r.variacionPct > 0 ? '+' : ''}${r.variacionPct}% vs. ${formatSoles(r.ventasAnteriorCents ?? 0)} del período anterior`

  return (
    <div className="flex flex-col gap-4">
      <p className="text-body-sm text-on-surface-variant">
        {rangoTexto} · fecha de compra, sin pedidos cancelados ni flete.
      </p>
      <section aria-label="Resumen" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Ventas" value={formatSoles(r.ventasCents)} hint={variacion} tone={r.variacionPct !== null && r.variacionPct < 0 ? 'warning' : 'neutral'} />
        <StatCard label="Pedidos" value={String(r.pedidos)} hint={`Ticket promedio ${formatSoles(r.ticketCents)} · ${r.unidades} piezas`} />
        <StatCard
          label="Margen bruto"
          value={r.margenCents === null ? '—' : formatSoles(r.margenCents)}
          hint={r.margenPct === null ? 'Sin costos registrados en el período' : `${pct(r.margenPct)} sobre ${formatSoles(r.ventasConCostoCents)} con costo`}
          tone={r.margenPct !== null && r.margenPct < 30 ? 'error' : 'success'}
        />
        <StatCard label="Cobertura de costos" value={pct(r.coberturaPct)} hint="De las ventas tienen costo de artesano" tone={r.coberturaPct !== null && r.coberturaPct < 80 ? 'warning' : 'success'} />
      </section>

      {bi.sinCosto.productos > 0 ? (
        <p role="note" className="flex items-start gap-2 rounded-md border border-warning/30 bg-warning-container px-4 py-3 text-body-md text-on-warning-container">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>
            {bi.sinCosto.productos} {bi.sinCosto.productos === 1 ? 'producto vendido no tiene' : 'productos vendidos no tienen'} costo de artesano ({formatSoles(bi.sinCosto.ventasCents)} en ventas): su margen no se puede calcular.{' '}
            <Link href="/admin/pim?calidad=costo&estado=todos" className="font-medium underline">
              Completar costos en el Catálogo PIM
            </Link>
          </span>
        </p>
      ) : null}

      {r.pedidos === 0 ? (
        <EmptyState title="No hay ventas en este período" />
      ) : (
        <>
          <div className="grid items-start gap-4 xl:grid-cols-2">
            <section aria-labelledby="evolucion" className="rounded-md border border-outline-variant bg-surface-lowest p-4">
              <h2 id="evolucion" className="mb-2 font-display text-title-sm text-on-surface">Ventas por mes</h2>
              <VentasChart meses={bi.serie} enCurso={bi.serieEnCurso} />
            </section>
            <TablaGrupos grupos={bi.grupos} filtros={filtros} />
          </div>
          <TablaProductos productos={bi.productos} />
        </>
      )}
    </div>
  )
}

function TablaGrupos({ grupos, filtros }: { grupos: Grupo[]; filtros: FiltrosBi }) {
  const tab = (a: FiltrosBi['agrupar'], label: string) => (
    <Link
      href={`/admin/bi${biQuery({ ...filtros, agrupar: a })}`}
      scroll={false}
      aria-current={filtros.agrupar === a ? 'true' : undefined}
      className="rounded px-2.5 py-1 text-label-md text-on-surface-variant hover:bg-surface-low aria-[current=true]:bg-secondary-container aria-[current=true]:text-on-secondary-container"
    >
      {label}
    </Link>
  )
  return (
    <section aria-labelledby="grupos" className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="grupos" className="font-display text-title-md text-on-surface">
          Rentabilidad por {filtros.agrupar === 'linea' ? 'línea' : 'colección'}
        </h2>
        <div className="flex gap-1" role="group" aria-label="Agrupar por">
          {tab('linea', 'Línea')}
          {tab('coleccion', 'Colección')}
        </div>
      </div>
      <div className="overflow-x-auto rounded-md border border-outline-variant bg-surface-lowest">
        <table className="w-full min-w-[560px] text-left text-body-sm">
          <thead className="bg-surface-low text-label-md uppercase text-on-surface-variant">
            <tr>
              <th scope="col" className="px-3 py-2">{filtros.agrupar === 'linea' ? 'Línea' : 'Colección'}</th>
              <th scope="col" className="px-3 py-2">Participación</th>
              <th scope="col" className="px-3 py-2 text-right">Ventas</th>
              <th scope="col" className="px-3 py-2 text-right">Piezas</th>
              <th scope="col" className="px-3 py-2 text-right">Pedidos</th>
              <th scope="col" className="px-3 py-2 text-right">Margen bruto</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant">
            {grupos.map((g) => (
              <tr key={g.nombre}>
                <th scope="row" className="px-3 py-2 font-normal text-on-surface">{g.nombre}</th>
                <td className="px-3 py-2">
                  <div className="flex items-center gap-2">
                    <svg viewBox="0 0 100 8" preserveAspectRatio="none" className="h-2 w-16 shrink-0" aria-hidden="true">
                      <rect width="100" height="8" rx="4" className="fill-surface-container" />
                      <rect width={Math.max(2, g.participacionPct)} height="8" rx="4" className="fill-primary" />
                    </svg>
                    <span className="tabular-nums text-on-surface-variant">{pct(g.participacionPct)}</span>
                  </div>
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{formatSoles(g.ventasCents)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{g.unidades}</td>
                <td className="px-3 py-2 text-right tabular-nums">{g.pedidos}</td>
                <td className="px-3 py-2 text-right">
                  <Margen r={g} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function TablaProductos({ productos }: { productos: ProductoVendido[] }) {
  const top = productos.slice(0, 25)
  return (
    <section aria-labelledby="productos" className="flex flex-col gap-2">
      <h2 id="productos" className="font-display text-title-md text-on-surface">
        Productos más vendidos {productos.length > top.length ? <span className="text-body-md text-on-surface-variant">(25 de {productos.length})</span> : null}
      </h2>
      <div className="overflow-x-auto rounded-md border border-outline-variant bg-surface-lowest">
        <table className="w-full min-w-[720px] text-left text-body-sm">
          <thead className="bg-surface-low text-label-md uppercase text-on-surface-variant">
            <tr>
              <th scope="col" className="px-3 py-2">Producto</th>
              <th scope="col" className="px-3 py-2 text-right">Piezas</th>
              <th scope="col" className="px-3 py-2 text-right">Ventas</th>
              <th scope="col" className="px-3 py-2 text-right">Precio prom.</th>
              <th scope="col" className="px-3 py-2 text-right">Costo</th>
              <th scope="col" className="px-3 py-2 text-right">Margen bruto</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant">
            {top.map((p) => (
              <tr key={p.productoId ?? p.nombre} className="hover:bg-surface-low">
                <th scope="row" className="px-3 py-2 font-normal">
                  {p.productoId ? (
                    <Link href={`/admin/pim/${p.productoId}`} className="text-primary hover:underline">
                      {p.nombre}
                    </Link>
                  ) : (
                    <span className="text-on-surface">{p.nombre} <span className="text-on-surface-variant">(ya no está en el catálogo)</span></span>
                  )}
                </th>
                <td className="px-3 py-2 text-right tabular-nums">{p.unidades}</td>
                <td className="px-3 py-2 text-right tabular-nums">{formatSoles(p.ventasCents)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{formatSoles(Math.round(p.ventasCents / Math.max(1, p.unidades)))}</td>
                <td className="px-3 py-2 text-right tabular-nums">
                  {p.sinCosto ? (
                    p.productoId ? (
                      <Link href={`/admin/pim/${p.productoId}`} className="text-warning underline">
                        Registrar
                      </Link>
                    ) : (
                      '—'
                    )
                  ) : (
                    formatSoles(p.costoCents)
                  )}
                </td>
                <td className="px-3 py-2 text-right">
                  <Margen r={p} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
