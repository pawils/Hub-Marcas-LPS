import { Download } from 'lucide-react'
import type { Metadata } from 'next'
import { Suspense } from 'react'
import { requireAuth } from '@/lib/auth/dal'
import { formatSoles, formatYmd, paginar } from '@/lib/pedidos/domain'
import { cargarTalleres } from '@/lib/talleres/api'
import { filtrarInscripciones, resumirInscripciones } from '@/lib/talleres/domain'
import { INSCRIPCIONES_PAGE_SIZE, inscripcionesQuery, parseFiltrosInscripciones, type FiltrosInscripcionesUrl } from '@/lib/talleres/filters'
import { ModuleHeader } from '../../_components/module-header'
import { EmptyState, Pagination, StatCard } from '../../_components/ui'
import { InscripcionManualForm } from '../talleres/_components/inscripcion-manual-form'
import { InscripcionesTabla } from '../talleres/_components/inscripciones-tabla'
import { InscripcionesFiltros } from './_components/inscripciones-filtros'

export const metadata: Metadata = { title: 'Inscripciones' }

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  // Cada página valida la sesión: el layout se renderiza en paralelo y no protege a la página.
  await requireAuth()
  const filtros = parseFiltrosInscripciones(await searchParams)
  return (
    <>
      <ModuleHeader
        title="Inscripciones"
        description="Inscritos a talleres (formulario web y registro manual), con control de pagos."
        actions={
          // Descarga de un archivo (Route Handler), no una página.
          <a href="/admin/inscripciones/exportar" download className="inline-flex h-9 items-center gap-1.5 rounded border border-outline-variant bg-surface-lowest px-3 text-label-lg text-primary hover:bg-surface-low">
            <Download aria-hidden="true" className="size-4" /> Exportar Excel
          </a>
        }
      />
      <Suspense key={inscripcionesQuery(filtros)} fallback={<div className="h-96 animate-pulse rounded-md bg-surface-container" aria-busy="true" />}>
        <Resultados filtros={filtros} />
      </Suspense>
    </>
  )
}

async function Resultados({ filtros }: { filtros: FiltrosInscripcionesUrl }) {
  const auth = await requireAuth()
  const { talleres, inscripciones } = await cargarTalleres(auth)
  const lista = filtrarInscripciones(inscripciones, filtros)
  const r = resumirInscripciones(lista)
  const pagina = paginar(lista, filtros.page, INSCRIPCIONES_PAGE_SIZE)
  const opciones = talleres.map((t) => ({ id: t.id, etiqueta: `${t.nombre} · ${formatYmd(t.fechaYmd)}`, paraNinos: t.paraNinos }))
  const abiertos = talleres.filter((t) => t.activo && !t.pasado)

  return (
    <div className="flex flex-col gap-4">
      <section aria-label="Resumen" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Inscripciones" value={String(r.total)} hint={`${r.asistentes} personas con acompañantes`} />
        <StatCard label="Con saldo" value={String(r.pendientes)} hint="Pendientes o con adelanto" tone={r.pendientes ? 'warning' : 'success'} />
        <StatCard label="Por cobrar" value={formatSoles(r.porCobrarCents)} tone={r.porCobrarCents ? 'warning' : 'neutral'} />
        <StatCard label="Cobrado" value={formatSoles(r.cobradoCents)} />
      </section>

      <InscripcionesFiltros filtros={filtros} talleres={opciones} />

      {lista.length === 0 ? (
        <EmptyState title={inscripciones.length ? 'No hay inscripciones con estos filtros' : 'Aún no hay inscripciones'} />
      ) : (
        <>
          <InscripcionesTabla items={pagina.items} />
          <Pagination {...pagina} hrefFor={(page) => `/admin/inscripciones${inscripcionesQuery({ ...filtros, page })}`} />
        </>
      )}

      <details className="rounded-md border border-outline-variant bg-surface-lowest">
        <summary className="cursor-pointer px-4 py-3 font-display text-title-sm text-on-surface">Inscribir a mano (WhatsApp, Instagram, llamada)</summary>
        <div className="border-t border-outline-variant p-4">
          <InscripcionManualForm talleres={opciones.filter((o) => abiertos.some((t) => t.id === o.id))} />
        </div>
      </details>
    </div>
  )
}
