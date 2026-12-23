import { ArrowLeft, ExternalLink, History, MessageCircle, TriangleAlert } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireAuth } from '@/lib/auth/dal'
import { parseRouteId } from '@/lib/legacy/binary-response'
import { getPedido, listPagosAdicionales } from '@/lib/pedidos/api'
import { formatFechaHora, formatSoles, formatYmd, toCents, type PedidoView } from '@/lib/pedidos/domain'
import { ENTREGA_INFO, ESTADO_PAGO_INFO, ESTADO_PEDIDO_INFO, VOUCHER_INFO } from '@/lib/pedidos/labels'
import type { PagoAdicional } from '@/lib/pedidos/schema'
import { Badge } from '../../../_components/ui'
import { AbonoForm, DespachoForm, EstadoForm, NotasForm, PagoForm } from './_components/acciones'

export const metadata: Metadata = { title: 'Detalle de pedido' }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth()
  const id = parseRouteId((await params).id)
  if (!id) notFound()

  const [pedido, pagos] = await Promise.all([getPedido(auth, id), listPagosAdicionales(auth, id).catch(() => [] as PagoAdicional[])])
  if (!pedido) notFound()

  const { totales } = pedido
  const estado = ESTADO_PEDIDO_INFO[pedido.estado]

  return (
    <div className="flex flex-col gap-4">
      <Link href="/admin/pedidos" className="inline-flex w-fit items-center gap-1 text-label-lg text-primary hover:underline">
        <ArrowLeft aria-hidden="true" className="size-4" /> Pedidos
      </Link>

      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-mono text-headline-lg text-on-surface">{pedido.codigo}</h1>
          <p className="text-body-md text-on-surface-variant">Compra: {formatFechaHora(pedido.fechaCompra)}{pedido.origen ? ` · Origen: ${pedido.origen}` : ''}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge tone={estado.tone}>{estado.paso}</Badge>
          <Badge tone={ESTADO_PAGO_INFO[pedido.estadoPago].tone}>{ESTADO_PAGO_INFO[pedido.estadoPago].label}</Badge>
          <Badge tone={VOUCHER_INFO[pedido.voucher.estado].tone}>{VOUCHER_INFO[pedido.voucher.estado].label}</Badge>
        </div>
      </header>

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="flex flex-col gap-4 xl:col-span-2">
          <Productos pedido={pedido} />

          <section className="rounded-md border border-outline-variant bg-surface-lowest p-4">
            <h2 className="mb-3 font-display text-title-sm text-on-surface">Cobranza</h2>
            {pedido.alertaCobranza ? (
              <p role="alert" className="mb-3 flex items-start gap-2 rounded bg-warning-container p-3 text-body-sm text-on-warning-container">
                <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                {pedido.alertaCobranza}
              </p>
            ) : null}
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <Dato label="Productos" value={formatSoles(totales.productosCents)} />
              <Dato
                label="Flete"
                value={totales.flete === 'gratis' ? 'Recojo gratis' : totales.flete === 'destino' ? 'Pago en destino' : `Cobrado ${formatSoles(totales.envioCobradoCents)}`}
              />
              <Dato label="Total a cobrar" value={formatSoles(totales.totalCents)} strong />
              <Dato label="Pagado" value={formatSoles(totales.pagadoCents)} />
              <Dato label="Saldo" value={formatSoles(totales.saldoCents)} strong warn={totales.saldoCents > 0} />
            </dl>

            <h3 className="mt-4 mb-2 text-label-md uppercase text-on-surface-variant">Comprobantes</h3>
            <ul className="divide-y divide-outline-variant rounded border border-outline-variant">
              <li className="flex flex-wrap items-center justify-between gap-2 p-3 text-body-sm">
                <div>
                  <p className="text-on-surface">Pago inicial (checkout) · {formatSoles(totales.reservaCents)}</p>
                  <p className="text-on-surface-variant">
                    {pedido.voucher.entidad ?? 'Entidad no detectada'}
                    {pedido.voucher.operacion ? ` · Op. ${pedido.voucher.operacion}` : ''}
                    {pedido.voucher.montoDetectadoCents !== null ? ` · Monto leído ${formatSoles(pedido.voucher.montoDetectadoCents)}` : ''}
                  </p>
                </div>
                {pedido.voucher.tieneComprobante ? <VerArchivo href={`/admin/pedidos/${pedido.id}/comprobante`} /> : <span className="text-on-surface-variant">Sin archivo</span>}
              </li>
              {pagos.map((pg) => (
                <li key={pg.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-body-sm">
                  <div>
                    <p className="text-on-surface">
                      {pg.etiqueta} · {formatSoles(toCents(pg.monto))}
                    </p>
                    <p className="text-on-surface-variant">
                      {pg.metodo_pago ?? '—'} · {formatFechaHora(pg.created_at)}
                      {pg.nota ? ` · ${pg.nota}` : ''}
                    </p>
                  </div>
                  {pg.tiene_comprobante ? <VerArchivo href={`/admin/pedidos/${pedido.id}/pagos/${pg.id}/comprobante`} /> : null}
                </li>
              ))}
            </ul>
          </section>

          <section className="grid gap-4 md:grid-cols-2">
            <div className="rounded-md border border-outline-variant bg-surface-lowest p-4">
              <h2 className="mb-3 font-display text-title-sm text-on-surface">Cliente</h2>
              <dl className="flex flex-col gap-2 text-body-sm">
                <Fila label="Nombre" value={pedido.cliente.nombre} />
                <Fila label="DNI" value={pedido.cliente.dni} mono />
                <Fila label="WhatsApp" value={pedido.cliente.whatsapp} mono />
              </dl>
              {pedido.cliente.whatsapp ? (
                <a
                  href={`https://wa.me/${waNumber(pedido.cliente.whatsapp)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex items-center gap-1 text-label-lg text-secondary hover:underline"
                >
                  <MessageCircle aria-hidden="true" className="size-4" /> Escribir por WhatsApp
                </a>
              ) : null}
            </div>
            <div className="rounded-md border border-outline-variant bg-surface-lowest p-4">
              <h2 className="mb-3 font-display text-title-sm text-on-surface">Entrega</h2>
              <dl className="flex flex-col gap-2 text-body-sm">
                <Fila label="Tipo" value={ENTREGA_INFO[pedido.entrega.tipo].label} />
                {pedido.entrega.tipo === 'provincia' ? <Fila label="Sede Shalom" value={pedido.entrega.sede} /> : null}
                <Fila label="Ciudad" value={pedido.entrega.ciudad} />
                <Fila label="Referencia" value={pedido.entrega.direccion} />
                <Fila label="Compromiso" value={pedido.fechaComprometida ? formatYmd(pedido.fechaComprometida) : null} />
                <Fila label="Courier" value={pedido.entrega.empresa} />
                <Fila label="Guía" value={pedido.entrega.guia} mono />
                <Fila label="Despachado" value={pedido.fechaDespacho ? formatYmd(pedido.fechaDespacho) : null} />
                <Fila label="Entregado" value={pedido.fechaEntregado ? formatYmd(pedido.fechaEntregado) : null} />
              </dl>
            </div>
          </section>
        </div>

        <aside className="flex flex-col gap-4" aria-label="Acciones">
          {/* key: al cambiar los datos tras guardar, el formulario se reinicia con los valores nuevos. */}
          <EstadoForm key={pedido.estado} id={pedido.id} estado={pedido.estado} />
          {pedido.entrega.tipo === 'provincia' && pedido.estado !== 'cancelado' ? (
            <DespachoForm key={`${pedido.entrega.empresa}|${pedido.entrega.guia}`} id={pedido.id} empresa={pedido.entrega.empresa} guia={pedido.entrega.guia} />
          ) : null}
          {pedido.estado !== 'cancelado' ? (
            <AbonoForm key={`abono-${pagos.length}-${totales.pagadoCents}`} id={pedido.id} siguiente={Math.min(10, pagos.reduce((n, p) => Math.max(n, p.numero_pago), 1) + 1)} saldo={totales.saldoCents / 100} />
          ) : null}
          <PagoForm key={`${pedido.estadoPago}|${totales.pagadoCents}`} id={pedido.id} estadoPago={pedido.estadoPago} pagado={totales.pagadoCents / 100} total={totales.totalCents / 100} />
          <NotasForm key={pedido.notas ?? ''} id={pedido.id} notas={pedido.notas} />
        </aside>
      </div>
    </div>
  )
}

function Productos({ pedido }: { pedido: PedidoView }) {
  return (
    <section className="rounded-md border border-outline-variant bg-surface-lowest p-4">
      <h2 className="mb-3 font-display text-title-sm text-on-surface">
        Productos <span className="text-on-surface-variant">({pedido.unidades} u.)</span>
      </h2>
      <ul className="divide-y divide-outline-variant">
        {pedido.lineas.map((l) => (
          <li key={l.key} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
            {l.imagen ? (
              // Imágenes del catálogo servidas desde el mismo origen (rewrite al legacy).
              // eslint-disable-next-line @next/next/no-img-element
              <img src={l.imagen} alt="" width={56} height={56} loading="lazy" className="size-14 shrink-0 rounded border border-outline-variant object-cover" />
            ) : (
              <div className="size-14 shrink-0 rounded bg-surface-container" />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-body-md text-on-surface">{l.nombre}</p>
              <p className="text-body-sm text-on-surface-variant">
                {l.sku ? `SKU ${l.sku}` : 'Sin SKU'}
                {l.esPreventa ? ` · Preventa${l.fechaEntrega ? ` (entrega ${formatYmd(l.fechaEntrega)})` : ''}` : ''}
              </p>
              {l.nombreOriginal ? (
                <p className="mt-1 inline-flex items-center gap-1 text-body-sm text-on-surface-variant">
                  <History aria-hidden="true" className="size-3.5" /> Vendido como “{l.nombreOriginal}”
                </p>
              ) : null}
              {l.huerfano ? <p className="mt-1 text-body-sm text-on-warning-container">Producto ya no existe en el catálogo.</p> : null}
            </div>
            <div className="text-right text-body-sm tabular-nums">
              <p className="text-on-surface">{formatSoles(l.subtotalCents)}</p>
              <p className="text-on-surface-variant">
                {l.cantidad} × {formatSoles(l.precioUnitCents)}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Dato({ label, value, strong, warn }: { label: string; value: string; strong?: boolean; warn?: boolean }) {
  return (
    <div>
      <dt className="text-label-sm uppercase text-on-surface-variant">{label}</dt>
      <dd className={`tabular-nums ${strong ? 'font-display text-title-md' : 'text-body-md'} ${warn ? 'text-on-warning-container' : 'text-on-surface'}`}>{value}</dd>
    </div>
  )
}

function Fila({ label, value, mono }: { label: string; value: string | null; mono?: boolean }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-on-surface-variant">{label}</dt>
      <dd className={`text-right text-on-surface ${mono ? 'font-mono' : ''}`}>{value || '—'}</dd>
    </div>
  )
}

function VerArchivo({ href }: { href: string }) {
  return (
    <a href={href} target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-label-lg text-primary hover:underline">
      Ver comprobante <ExternalLink aria-hidden="true" className="size-3.5" />
    </a>
  )
}

/** Normaliza un celular peruano para wa.me (solo dígitos, con prefijo 51). */
function waNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '')
  return digits.length === 9 ? `51${digits}` : digits
}
