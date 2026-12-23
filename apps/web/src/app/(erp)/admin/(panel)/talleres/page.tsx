import { MapPin, Plus, Users } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { requireAuth } from '@/lib/auth/dal'
import { env } from '@/env'
import { formatSoles, formatYmd } from '@/lib/pedidos/domain'
import { cargarTalleres } from '@/lib/talleres/api'
import { enlaceInscripcion } from '@/lib/talleres/domain'
import { ModuleHeader } from '../../_components/module-header'
import { Badge, EmptyState, StatCard } from '../../_components/ui'
import { CopiarEnlace } from './_components/copiar-enlace'

export const metadata: Metadata = { title: 'Talleres & Links' }

export default async function Page() {
  // Cada página valida la sesión: el layout se renderiza en paralelo y no protege a la página.
  await requireAuth()
  return (
    <>
      <ModuleHeader
        title="Talleres & Links"
        description="Talleres presenciales, cupos, cobranza y enlaces de inscripción para redes."
        actions={
          <Link href="/admin/talleres/nuevo" className="inline-flex h-9 items-center gap-1.5 rounded bg-primary px-3 text-label-lg text-on-primary hover:bg-primary-container">
            <Plus aria-hidden="true" className="size-4" /> Nuevo taller
          </Link>
        }
      />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-md bg-surface-container" aria-busy="true" />}>
        <Lista />
      </Suspense>
    </>
  )
}

async function Lista() {
  const auth = await requireAuth()
  const { talleres } = await cargarTalleres(auth)
  const proximos = talleres.filter((t) => !t.pasado)
  const base = env.PUBLIC_SITE_URL
  const sum = (f: (t: (typeof talleres)[number]) => number, ts = proximos) => ts.reduce((n, t) => n + f(t), 0)

  return (
    <div className="flex flex-col gap-4">
      <section aria-label="Resumen" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Próximos talleres" value={String(proximos.length)} hint={`${proximos.filter((t) => t.activo).length} visibles en el formulario`} />
        <StatCard label="Inscritos próximos" value={String(sum((t) => t.inscritos))} hint={`${sum((t) => t.asistentes)} personas con acompañantes`} />
        <StatCard label="Por cobrar" value={formatSoles(sum((t) => t.porCobrarCents))} hint="Saldos de próximos talleres" tone={sum((t) => t.porCobrarCents) ? 'warning' : 'neutral'} />
        <StatCard label="Cobrado (histórico)" value={formatSoles(sum((t) => t.cobradoCents, talleres))} hint={`${talleres.length} talleres registrados`} />
      </section>

      {talleres.length === 0 ? (
        <EmptyState title="Aún no hay talleres">Crea el primero y comparte su enlace de inscripción.</EmptyState>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {talleres.map((t) => (
            <li key={t.id} className={`flex flex-col gap-3 rounded-md border border-outline-variant bg-surface-lowest p-4 ${t.pasado ? 'opacity-70' : ''}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link href={`/admin/talleres/${t.id}`} className="font-display text-title-sm text-on-surface hover:text-primary hover:underline">
                    {t.nombre}
                  </Link>
                  <p className="text-body-sm text-on-surface-variant">
                    {formatYmd(t.fechaYmd)}
                    {t.hora ? ` · ${t.hora}` : ''} · {t.precioCents ? formatSoles(t.precioCents) : 'Gratis'}
                  </p>
                  {t.ubicacion ? (
                    <p className="mt-0.5 flex items-start gap-1 text-body-sm text-on-surface-variant">
                      <MapPin aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" /> {t.ubicacion}
                    </p>
                  ) : null}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  {t.pasado ? <Badge tone="neutral">Realizado</Badge> : t.activo ? <Badge tone="success">Inscripción abierta</Badge> : <Badge tone="warning">Oculto</Badge>}
                  {t.paraNinos ? <Badge tone="info">Niños</Badge> : null}
                </div>
              </div>
              <dl className="grid grid-cols-3 gap-2 border-t border-outline-variant pt-3 text-body-sm">
                <div>
                  <dt className="text-on-surface-variant">Inscritos</dt>
                  <dd className="flex items-center gap-1 font-medium tabular-nums text-on-surface">
                    <Users aria-hidden="true" className="size-3.5" /> {t.inscritos}
                    {t.asistentes > t.inscritos ? <span className="font-normal text-on-surface-variant">({t.asistentes} pers.)</span> : null}
                  </dd>
                </div>
                <div>
                  <dt className="text-on-surface-variant">Cobrado</dt>
                  <dd className="font-medium tabular-nums text-on-surface">{formatSoles(t.cobradoCents)}</dd>
                </div>
                <div>
                  <dt className="text-on-surface-variant">Por cobrar</dt>
                  <dd className={`font-medium tabular-nums ${t.porCobrarCents ? 'text-warning' : 'text-on-surface'}`}>{formatSoles(t.porCobrarCents)}</dd>
                </div>
              </dl>
              <div className="flex flex-wrap items-center gap-2">
                <Link href={`/admin/talleres/${t.id}`} className="inline-flex h-8 items-center rounded border border-outline-variant px-2.5 text-label-md text-on-surface hover:bg-surface-low">
                  Gestionar
                </Link>
                {t.activo && !t.pasado ? <CopiarEnlace url={enlaceInscripcion(base, t.id)} /> : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
