import { Download } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { requireAuth } from '@/lib/auth/dal'
import { formatSoles, formatYmd } from '@/lib/pedidos/domain'
import { listReclamos } from '@/lib/reclamaciones/api'
import { ESTADO_RECLAMO_INFO, filtrarReclamos, PLAZO_INFO, plazoTexto, resumirReclamos } from '@/lib/reclamaciones/domain'
import { parseFiltrosReclamos, reclamosQuery, type FiltrosReclamosUrl } from '@/lib/reclamaciones/filters'
import { ModuleHeader } from '../../_components/module-header'
import { Badge, EmptyState, StatCard } from '../../_components/ui'
import { ProveedorForm } from './_components/proveedor-form'
import { ReclamosFiltros } from './_components/reclamos-filtros'

export const metadata: Metadata = { title: 'Reclamaciones' }

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  // Cada página valida la sesión: el layout se renderiza en paralelo y no protege a la página.
  await requireAuth()
  const filtros = parseFiltrosReclamos(await searchParams)
  return (
    <>
      <ModuleHeader
        title="Libro de Reclamaciones"
        description="Hojas virtuales, plazo legal de 15 días hábiles y respuestas formales (Ley N.° 29571 y D.S. N.° 101-2022-PCM)."
        actions={
          // Descarga de un archivo (Route Handler), no una página: <Link> intentaría navegar/precargar.
          <a href="/admin/reclamaciones/exportar" download className="inline-flex h-9 items-center gap-1.5 rounded border border-outline-variant bg-surface-lowest px-3 text-label-lg text-primary hover:bg-surface-low">
            <Download aria-hidden="true" className="size-4" /> Exportar Excel
          </a>
        }
      />
      <Suspense key={reclamosQuery(filtros)} fallback={<div className="h-96 animate-pulse rounded-md bg-surface-container" aria-busy="true" />}>
        <Resultados filtros={filtros} />
      </Suspense>
    </>
  )
}

async function Resultados({ filtros }: { filtros: FiltrosReclamosUrl }) {
  const auth = await requireAuth()
  const { proveedor, reclamos } = await listReclamos(auth)
  const resumen = resumirReclamos(reclamos)
  const lista = filtrarReclamos(reclamos, filtros)

  return (
    <div className="flex flex-col gap-4">
      <section aria-label="Resumen" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Abiertos" value={String(resumen.abiertos)} hint={`${resumen.total} hojas en total`} tone={resumen.abiertos ? 'warning' : 'success'} />
        <StatCard label="Fuera de plazo" value={String(resumen.vencidos)} hint="Riesgo de sanción de INDECOPI" tone={resumen.vencidos ? 'error' : 'success'} />
        <StatCard label="Por vencer" value={String(resumen.urgentes)} hint="5 días hábiles o menos" tone={resumen.urgentes ? 'warning' : 'neutral'} />
        <StatCard
          label="Respondidos a tiempo"
          value={resumen.cumplimientoPct === null ? '—' : `${resumen.cumplimientoPct}%`}
          hint={`${resumen.respondidos} respondidos`}
          tone={resumen.cumplimientoPct === null || resumen.cumplimientoPct === 100 ? 'success' : 'warning'}
        />
      </section>

      <ReclamosFiltros filtros={filtros} />

      {lista.length === 0 ? (
        <EmptyState title={filtros.vista === 'abiertos' && !filtros.q ? 'No hay reclamos abiertos' : 'No hay hojas con estos filtros'} />
      ) : (
        <div className="overflow-x-auto rounded-md border border-outline-variant bg-surface-lowest">
          <table className="w-full min-w-[820px] text-left text-body-sm">
            <thead className="bg-surface-low text-label-md uppercase text-on-surface-variant">
              <tr>
                <th scope="col" className="px-3 py-2">Hoja</th>
                <th scope="col" className="px-3 py-2">Consumidor</th>
                <th scope="col" className="px-3 py-2">Tipo</th>
                <th scope="col" className="px-3 py-2">Plazo legal</th>
                <th scope="col" className="px-3 py-2">Estado</th>
                <th scope="col" className="px-3 py-2 text-right">Monto</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {lista.map((r) => (
                <tr key={r.hoja.id} className="hover:bg-surface-low">
                  <td className="whitespace-nowrap px-3 py-2">
                    <Link href={`/admin/reclamaciones/${r.hoja.id}`} className="font-mono text-primary hover:underline">
                      {r.hoja.numero_hoja}
                    </Link>
                    <span className="block text-on-surface-variant">{formatYmd(r.presentadoYmd)}</span>
                  </td>
                  <td className="px-3 py-2">
                    <span className="block text-on-surface">{r.hoja.consumidor_nombre}</span>
                    <span className="block text-on-surface-variant">{r.hoja.codigo_pedido_ref || r.hoja.descripcion_bien || '—'}</span>
                  </td>
                  <td className="px-3 py-2 capitalize">{r.hoja.tipo_reclamacion}</td>
                  <td className="px-3 py-2">
                    <Badge tone={PLAZO_INFO[r.plazo].tone}>{PLAZO_INFO[r.plazo].label}</Badge>
                    <span className="mt-1 block text-on-surface-variant">{plazoTexto(r)}</span>
                  </td>
                  <td className="px-3 py-2">
                    <Badge tone={ESTADO_RECLAMO_INFO[r.hoja.estado].tone}>{ESTADO_RECLAMO_INFO[r.hoja.estado].label}</Badge>
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.hoja.monto_reclamado > 0 ? formatSoles(Math.round(r.hoja.monto_reclamado * 100)) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <details className="rounded-md border border-outline-variant bg-surface-lowest">
        <summary className="cursor-pointer px-4 py-3 font-display text-title-sm text-on-surface">Datos del proveedor (aparecen en cada hoja)</summary>
        <div className="border-t border-outline-variant p-4">
          <ProveedorForm key={JSON.stringify(proveedor)} proveedor={proveedor} />
        </div>
      </details>
    </div>
  )
}

