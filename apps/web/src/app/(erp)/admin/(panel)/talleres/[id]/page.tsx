import { ArrowLeft, CircleCheck } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { env } from '@/env'
import { requireAuth } from '@/lib/auth/dal'
import { formatSoles, formatYmd } from '@/lib/pedidos/domain'
import { cargarTalleres } from '@/lib/talleres/api'
import { enlaceInscripcion, filtrarInscripciones, resumirInscripciones } from '@/lib/talleres/domain'
import { ModuleHeader } from '../../../_components/module-header'
import { EmptyState, StatCard } from '../../../_components/ui'
import { CopiarEnlace } from '../_components/copiar-enlace'
import { InscripcionManualForm } from '../_components/inscripcion-manual-form'
import { InscripcionesTabla } from '../_components/inscripciones-tabla'
import { TallerForm } from '../_components/taller-form'

export const metadata: Metadata = { title: 'Taller' }

export default async function Page({ params, searchParams }: PageProps<'/admin/talleres/[id]'>) {
  await requireAuth()
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-md bg-surface-container" aria-busy="true" />}>
      <Detalle params={params} searchParams={searchParams} />
    </Suspense>
  )
}

async function Detalle({ params, searchParams }: Pick<PageProps<'/admin/talleres/[id]'>, 'params' | 'searchParams'>) {
  const auth = await requireAuth()
  const id = Number((await params).id)
  if (!Number.isInteger(id) || id <= 0) notFound()
  const creado = (await searchParams).creado === '1'
  const { talleres, inscripciones } = await cargarTalleres(auth)
  const t = talleres.find((x) => x.id === id)
  if (!t) notFound()
  const inscritos = filtrarInscripciones(inscripciones, { q: '', taller: id })
  const r = resumirInscripciones(inscritos)
  const enlace = enlaceInscripcion(env.PUBLIC_SITE_URL, id)

  return (
    <>
      <Link href="/admin/talleres" className="inline-flex w-fit items-center gap-1 text-label-md text-primary hover:underline">
        <ArrowLeft aria-hidden="true" className="size-3.5" /> Talleres
      </Link>
      <ModuleHeader
        title={t.nombre}
        description={`${formatYmd(t.fechaYmd)}${t.hora ? ` · ${t.hora}` : ''}${t.ubicacion ? ` · ${t.ubicacion}` : ''}`}
        actions={t.activo && !t.pasado ? <CopiarEnlace url={enlace} /> : null}
      />
      {creado ? (
        <p role="status" className="flex items-center gap-2 rounded-md border border-success/30 bg-success-container px-4 py-3 text-body-md text-on-success-container">
          <CircleCheck aria-hidden="true" className="size-4" /> Taller creado. {t.activo ? 'Ya aparece en el formulario de inscripción.' : 'Está oculto: actívalo cuando quieras abrir inscripciones.'}
        </p>
      ) : null}

      <section aria-label="Resumen" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Inscritos" value={String(r.total)} hint={`${r.asistentes} personas con acompañantes`} />
        <StatCard label="Cobrado" value={formatSoles(r.cobradoCents)} hint={`Precio ${t.precioCents ? formatSoles(t.precioCents) : 'gratis'}`} />
        <StatCard label="Por cobrar" value={formatSoles(r.porCobrarCents)} hint={`${r.pendientes} con saldo`} tone={r.porCobrarCents ? 'warning' : 'success'} />
        <StatCard label="Ingreso esperado" value={formatSoles(r.cobradoCents + r.porCobrarCents)} hint="Si todos pagan" />
      </section>

      <div className="grid gap-4 xl:grid-cols-[1fr_22rem]">
        <section aria-labelledby="inscritos" className="flex min-w-0 flex-col gap-3">
          <h2 id="inscritos" className="font-display text-title-md text-on-surface">Inscritos</h2>
          {inscritos.length ? <InscripcionesTabla items={inscritos} conTaller={false} /> : <EmptyState title="Aún no hay inscritos">Comparte el enlace de inscripción o registra a alguien a mano.</EmptyState>}
          {t.activo ? (
          <details className="rounded-md border border-outline-variant bg-surface-lowest" open={!t.pasado}>
            <summary className="cursor-pointer px-4 py-3 font-display text-title-sm text-on-surface">Inscribir a mano (WhatsApp, Instagram, llamada)</summary>
            <div className="border-t border-outline-variant p-4">
              <InscripcionManualForm fijo={t.id} talleres={[{ id: t.id, etiqueta: t.nombre, paraNinos: t.paraNinos }]} />
            </div>
          </details>
          ) : (
            <p className="text-body-sm text-on-surface-variant">El taller está oculto: márcalo como visible para inscribir participantes.</p>
          )}
        </section>
        <section aria-labelledby="datos" className="flex flex-col gap-3">
          <h2 id="datos" className="font-display text-title-md text-on-surface">Datos del taller</h2>
          <TallerForm
            apilado
            id={t.id}
            valores={{
              nombre: t.nombre,
              fecha: t.fechaYmd,
              hora: t.hora ?? '',
              ubicacion: t.ubicacion ?? '',
              precio: (t.precioCents / 100).toFixed(2),
              es_para_ninos: t.paraNinos,
              activo: t.activo,
            }}
          />
        </section>
      </div>
    </>
  )
}
