import { ArrowLeft } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireAuth } from '@/lib/auth/dal'
import { getFichaProducto } from '@/lib/inventario/api'
import { ESTADO_STOCK_INFO, movimientoInfo, resumirKardex, toItem } from '@/lib/inventario/domain'
import { parseRouteId } from '@/lib/legacy/binary-response'
import { formatFechaHora, formatSoles, formatYmd, toCents } from '@/lib/pedidos/domain'
import { Badge, EmptyState, StatCard } from '../../../_components/ui'
import { MovimientoForm } from './_components/movimiento-form'

export const metadata: Metadata = { title: 'Ficha de inventario' }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth()
  const id = parseRouteId((await params).id)
  if (!id) notFound()
  const ficha = await getFichaProducto(auth, id)
  if (!ficha) notFound()

  const item = toItem(ficha.producto)
  const totales = resumirKardex(ficha.kardex)
  const estado = ESTADO_STOCK_INFO[item.estado]

  return (
    <div className="flex flex-col gap-4">
      <Link href="/admin/inventario" className="inline-flex w-fit items-center gap-1 text-label-lg text-primary hover:underline">
        <ArrowLeft aria-hidden="true" className="size-4" /> Inventario
      </Link>

      <header className="flex flex-wrap items-center gap-4">
        {item.imagen ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.imagen} alt="" width={64} height={64} className="size-16 rounded border border-outline-variant object-cover" />
        ) : null}
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-headline-lg text-on-surface">{item.nombre}</h1>
          <p className="font-mono text-body-sm text-on-surface-variant">
            SKU {item.sku ?? '—'} · EAN {item.ean ?? '—'}
          </p>
        </div>
        <Badge tone={estado.tone}>{estado.label}</Badge>
      </header>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Indicadores del producto">
        <StatCard label="Stock actual" value={String(item.stock)} hint={`Mínimo ${item.minimo}${item.ubicacion ? ` · ${item.ubicacion}` : ''}`} tone={item.estado === 'agotado' ? 'error' : item.estado === 'bajo' ? 'warning' : 'neutral'} />
        <StatCard label="Precio vigente" value={formatSoles(item.precioCents)} hint={item.costoCents !== null ? `Costo ${formatSoles(item.costoCents)} · margen ${item.margenPct}%` : 'Sin costo cargado'} tone="primary" />
        <StatCard label="Vendidas (kardex)" value={String(totales.ventas)} hint={`Entradas ${totales.entradas} · mermas ${totales.mermas}`} />
        <StatCard
          label="Último conteo"
          value={item.ultimoConteo ? formatFechaHora(item.ultimoConteo).split(',')[0] : 'Nunca'}
          hint={item.estado === 'preventa' && item.fechaPreventa ? `Preventa: entrega ${formatYmd(item.fechaPreventa)}` : 'Conteo físico en almacén'}
        />
      </section>

      <div className="grid gap-4 xl:grid-cols-3">
        <section className="rounded-md border border-outline-variant bg-surface-lowest xl:col-span-2" aria-label="Kardex">
          <h2 className="border-b border-outline-variant p-4 font-display text-title-sm text-on-surface">Kardex (últimos {ficha.kardex.length} movimientos)</h2>
          {ficha.kardex.length === 0 ? (
            <div className="p-4">
              <EmptyState title="Sin movimientos registrados" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-body-sm">
                <thead className="bg-surface-low text-label-md uppercase text-on-surface-variant">
                  <tr>
                    <th scope="col" className="px-3 py-2">Fecha</th>
                    <th scope="col" className="px-3 py-2">Movimiento</th>
                    <th scope="col" className="px-3 py-2 text-right">Antes</th>
                    <th scope="col" className="px-3 py-2 text-right">Δ</th>
                    <th scope="col" className="px-3 py-2 text-right">Después</th>
                    <th scope="col" className="px-3 py-2">Referencia</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {ficha.kardex.map((m) => {
                    const info = movimientoInfo(m.tipo_movimiento)
                    return (
                      <tr key={m.id}>
                        <td className="whitespace-nowrap px-3 py-2 text-on-surface-variant">{formatFechaHora(m.created_at)}</td>
                        <td className="px-3 py-2">
                          <Badge tone={info.tone}>{info.label}</Badge>
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">{m.cantidad_anterior ?? '—'}</td>
                        <td className={`px-3 py-2 text-right tabular-nums ${m.delta > 0 ? 'text-success' : m.delta < 0 ? 'text-error' : 'text-on-surface-variant'}`}>
                          {m.delta > 0 ? `+${m.delta}` : m.delta}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-on-surface">{m.cantidad_nueva ?? '—'}</td>
                        <td className="max-w-64 px-3 py-2 text-on-surface-variant">
                          <span className="line-clamp-2">{m.motivo_referencia ?? '—'}</span>
                          {m.costo_unitario && toCents(m.costo_unitario) > 0 ? <span className="block">Costo {formatSoles(toCents(m.costo_unitario))}</span> : null}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <aside className="flex flex-col gap-4">
          {/* key: tras registrar, el formulario se reinicia con el stock nuevo. */}
          <MovimientoForm key={`${item.stock}-${ficha.kardex[0]?.id ?? 0}`} productoId={item.id} stock={item.stock} />
          <section className="rounded-md border border-outline-variant bg-surface-lowest p-4 text-body-sm">
            <h2 className="mb-2 font-display text-title-sm text-on-surface">Datos del producto</h2>
            <dl className="flex flex-col gap-1.5">
              {[
                ['Línea', item.linea],
                ['Colección', item.coleccion],
                ['Ubicación', item.ubicacion],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3">
                  <dt className="text-on-surface-variant">{k}</dt>
                  <dd className="text-right text-on-surface">{v || '—'}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-on-surface-variant">Precios, fotos y descripción se editan en Catálogo PIM.</p>
          </section>
        </aside>
      </div>
    </div>
  )
}
