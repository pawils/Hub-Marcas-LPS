import { AlertTriangle, ArrowRight, CircleAlert, Info } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { requireAuth } from '@/lib/auth/dal'
import { cargarPanel } from '@/lib/dashboard/api'
import { alertas, comparativoMes, embudo, proximasEntregas, proximosTalleres, ventasPorMes } from '@/lib/dashboard/domain'
import { resumirInventario } from '@/lib/inventario/domain'
import { dateOnly, formatSoles, formatYmd, limaYmd, resumir } from '@/lib/pedidos/domain'
import { ESTADO_PEDIDO_INFO, type Tone } from '@/lib/pedidos/labels'
import { resumirPim } from '@/lib/pim/domain'
import { ModuleHeader } from '../_components/module-header'
import { Badge, StatCard } from '../_components/ui'
import { VentasChart } from './_components/ventas-chart'

export const metadata: Metadata = { title: 'Entorno General' }

const fechaLarga = new Intl.DateTimeFormat('es-PE', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

export default async function Page() {
  // Cada página valida la sesión: el layout se renderiza en paralelo y no protege a la página.
  const auth = await requireAuth()
  const hoy = limaYmd(new Date())
  return (
    <>
      <ModuleHeader title="Entorno General" description={`${fechaLarga.format(new Date(`${hoy}T12:00:00Z`))} · ${auth.user.negocioNombre}`} />
      <Suspense fallback={<div className="h-[32rem] animate-pulse rounded-md bg-surface-container" aria-busy="true" />}>
        <Panel hoy={hoy} />
      </Suspense>
    </>
  )
}

const ICONO: Partial<Record<Tone, typeof Info>> = { error: CircleAlert, warning: AlertTriangle }
const BORDE: Partial<Record<Tone, string>> = { error: 'border-l-error', warning: 'border-l-warning', info: 'border-l-info' }

function Tarjeta({ titulo, accion, children, className = '' }: { titulo: string; accion?: { href: string; label: string }; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-md border border-outline-variant bg-surface-lowest ${className}`} aria-label={titulo}>
      <header className="flex items-center justify-between gap-2 border-b border-outline-variant px-4 py-3">
        <h2 className="font-display text-title-sm text-on-surface">{titulo}</h2>
        {accion ? (
          <Link href={accion.href} className="inline-flex items-center gap-1 text-label-md text-primary hover:underline">
            {accion.label} <ArrowRight aria-hidden="true" className="size-3.5" />
          </Link>
        ) : null}
      </header>
      <div className="p-4">{children}</div>
    </section>
  )
}

async function Panel({ hoy }: { hoy: string }) {
  const auth = await requireAuth()
  const d = await cargarPanel(auth)

  const resumen = resumir(d.pedidos)
  const mes = comparativoMes(d.pedidos, hoy)
  const inv = resumirInventario(d.inventario)
  const pim = resumirPim(d.pim)
  const activos = d.pedidos.filter((p) => !p.archivado)
  const bandeja = alertas({ pedidos: d.pedidos, inventario: d.inventario, pim: d.pim, reclamaciones: d.reclamaciones, hoyYmd: hoy })
  const entregas = proximasEntregas(d.pedidos, hoy, 7)
  const talleres = d.talleres ? proximosTalleres(d.talleres, hoy).slice(0, 3) : null
  const recientes = [...d.pedidos].sort((a, b) => b.fechaCompra.localeCompare(a.fechaCompra)).slice(0, 5)
  const etapas = embudo(d.pedidos)
  const maxEtapa = Math.max(1, ...etapas.map((e) => e.cantidad))

  const variacion =
    mes.variacionPct === null ? 'Sin ventas en el mismo tramo del mes anterior' : `${mes.variacionPct > 0 ? '+' : ''}${mes.variacionPct}% vs. mismo tramo del mes anterior`

  return (
    <div className="flex flex-col gap-4">
      <section aria-label="Indicadores clave" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Ventas del mes" value={formatSoles(mes.actualCents)} hint={`${mes.pedidosActual} pedidos · ${variacion}`} tone="primary" />
        <StatCard label="Por cobrar" value={formatSoles(resumen.porCobrarCents)} hint={`${resumen.conSaldo} pedidos con saldo`} tone={resumen.porCobrarCents > 0 ? 'warning' : 'success'} />
        <StatCard label="Pedidos en curso" value={String(activos.length)} hint={`${entregas.length} con entrega en los próximos 7 días`} />
        <StatCard
          label="Quiebres de stock"
          value={String(inv.agotados + inv.bajoMinimo)}
          hint={`${inv.agotados} agotados · catálogo al ${pim.completitudPromedio}%`}
          tone={inv.agotados ? 'error' : inv.bajoMinimo ? 'warning' : 'success'}
        />
      </section>

      <div className="grid items-start gap-4 xl:grid-cols-3">
        <div className="flex flex-col gap-4 xl:col-span-2">
          <Tarjeta titulo={`Requiere atención${bandeja.length ? ` (${bandeja.length})` : ''}`}>
            {bandeja.length === 0 ? (
              <p className="text-body-md text-on-surface-variant">Todo al día. No hay pendientes críticos.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {bandeja.map((a) => {
                  const Icono = ICONO[a.tone] ?? Info
                  return (
                    <li key={a.id}>
                      <Link href={a.href} className={`flex items-start gap-3 rounded border border-l-4 border-outline-variant ${BORDE[a.tone] ?? ''} p-3 hover:bg-surface-low`}>
                        <Icono aria-hidden="true" className={`mt-0.5 size-4 shrink-0 ${a.tone === 'error' ? 'text-error' : a.tone === 'warning' ? 'text-warning' : 'text-info'}`} />
                        <span className="min-w-0 flex-1">
                          <span className="block text-label-lg text-on-surface">{a.titulo}</span>
                          <span className="block text-body-sm text-on-surface-variant">{a.detalle}</span>
                        </span>
                        <ArrowRight aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-on-surface-variant" />
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
            {d.reclamaciones === null || d.talleres === null ? (
              <p className="mt-3 text-body-sm text-on-warning-container">
                No se pudo consultar {[d.reclamaciones === null && 'Reclamaciones', d.talleres === null && 'Talleres'].filter(Boolean).join(' ni ')}. Revisa ese módulo directamente.
              </p>
            ) : null}
          </Tarjeta>

          <Tarjeta titulo="Ventas de los últimos 6 meses" accion={{ href: '/admin/bi', label: 'BI & Rentabilidad' }}>
            <VentasChart meses={ventasPorMes(d.pedidos, hoy, 6)} />
          </Tarjeta>

          <Tarjeta titulo="Últimos pedidos" accion={{ href: '/admin/pedidos?vista=todos', label: 'Ver todos' }}>
            <ul className="divide-y divide-outline-variant">
              {recientes.map((p) => (
                <li key={p.id}>
                  <Link href={`/admin/pedidos/${p.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 hover:bg-surface-low">
                    <span className="whitespace-nowrap font-mono text-body-sm text-primary">{p.codigo}</span>
                    <span className="min-w-0 flex-1 truncate text-body-md text-on-surface">{p.cliente.nombre}</span>
                    <Badge tone={ESTADO_PEDIDO_INFO[p.estado].tone}>{ESTADO_PEDIDO_INFO[p.estado].label}</Badge>
                    <span className="w-24 text-right text-body-sm tabular-nums text-on-surface">{formatSoles(p.totales.totalCents)}</span>
                    <span className="w-24 text-right text-body-sm text-on-surface-variant">{formatYmd(p.fechaCompraYmd)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Tarjeta>
        </div>

        <aside className="flex flex-col gap-4">
          <Tarjeta titulo="Pedidos por etapa" accion={{ href: '/admin/pedidos', label: 'Pedidos' }}>
            <ul className="flex flex-col gap-2.5">
              {etapas.map((e) => (
                <li key={e.estado}>
                  <Link href={`/admin/pedidos?estado=${e.estado}`} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 hover:underline">
                    <span className="text-body-sm text-on-surface">{ESTADO_PEDIDO_INFO[e.estado].paso}</span>
                    <span className="text-label-lg tabular-nums text-on-surface">{e.cantidad}</span>
                    <meter min={0} max={maxEtapa} value={e.cantidad} aria-label={`${ESTADO_PEDIDO_INFO[e.estado].label}: ${e.cantidad}`} className="sr-only" />
                    <svg aria-hidden="true" viewBox="0 0 100 4" preserveAspectRatio="none" className="col-span-2 h-1.5 w-full">
                      <rect width={100} height={4} rx={2} className="fill-surface-container" />
                      {e.cantidad > 0 ? <rect width={(e.cantidad / maxEtapa) * 100} height={4} rx={2} className="fill-primary" /> : null}
                    </svg>
                  </Link>
                </li>
              ))}
            </ul>
          </Tarjeta>

          <Tarjeta titulo="Entregas próximos 7 días">
            {entregas.length === 0 ? (
              <p className="text-body-sm text-on-surface-variant">No hay entregas comprometidas esta semana.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {entregas.slice(0, 6).map((p) => (
                  <li key={p.id}>
                    <Link href={`/admin/pedidos/${p.id}`} className="flex items-center gap-2 text-body-sm hover:underline">
                      <span className="w-20 shrink-0 text-on-surface-variant">{formatYmd(p.fechaComprometida)}</span>
                      <span className="min-w-0 flex-1 truncate text-on-surface">{p.cliente.nombre}</span>
                      <span className="font-mono text-primary">{p.codigo}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Tarjeta>

          <Tarjeta titulo="Próximos talleres" accion={{ href: '/admin/talleres', label: 'Talleres' }}>
            {talleres === null ? (
              <p className="text-body-sm text-on-warning-container">Sin datos de talleres por ahora.</p>
            ) : talleres.length === 0 ? (
              <p className="text-body-sm text-on-surface-variant">No hay talleres programados.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {talleres.map((t) => (
                  <li key={t.id} className="flex items-center gap-2 text-body-sm">
                    <span className="w-20 shrink-0 text-on-surface-variant">{formatYmd(dateOnly(t.fecha))}</span>
                    <span className="min-w-0 flex-1 truncate text-on-surface">{t.nombre}</span>
                    <span className="tabular-nums text-on-surface-variant">{t.inscritos} inscritos</span>
                  </li>
                ))}
              </ul>
            )}
          </Tarjeta>
        </aside>
      </div>
    </div>
  )
}
