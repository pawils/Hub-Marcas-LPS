'use client'

import { History, LoaderCircle } from 'lucide-react'
import Link from 'next/link'
import { useActionState, useState } from 'react'
import { Badge } from '../../../_components/ui'
import { cambiarEstadoMasivo, type ActionState } from '@/lib/pedidos/actions'
import { ENTREGA_INFO, ESTADO_PAGO_INFO, ESTADO_PEDIDO_INFO, VOUCHER_INFO } from '@/lib/pedidos/labels'
import { ESTADOS_PEDIDO, type EstadoPago, type EstadoPedido, type TipoEntrega, type VerificacionVoucher } from '@/lib/pedidos/schema'

export interface PedidoRow {
  id: number
  codigo: string
  fechaCompra: string
  cliente: string
  whatsapp: string | null
  productos: { key: string; nombre: string; nombreOriginal: string | null; cantidad: number }[]
  unidades: number
  total: string
  pagado: string
  saldo: string | null
  alertaCobranza: string | null
  estado: EstadoPedido
  estadoPago: EstadoPago
  voucher: VerificacionVoucher
  entrega: TipoEntrega
  destino: string | null
  seguimiento: string | null
}

const ESTADOS_MASIVOS = ESTADOS_PEDIDO.filter((e) => e !== 'cancelado')
const initial: ActionState = {}

/** `children`: lo que se muestra cuando no hay filas (estado vacío). */
export function PedidosTabla({ rows, children }: { rows: PedidoRow[]; children?: React.ReactNode }) {
  const [selected, setSelected] = useState<ReadonlySet<number>>(new Set())
  const [state, formAction, pending] = useActionState(cambiarEstadoMasivo, initial)

  // Tras una acción correcta se limpia la selección (ajuste de estado en render,
  // patrón recomendado por React en lugar de un efecto).
  const [handledAt, setHandledAt] = useState(state.at)
  if (state.at !== handledAt) {
    setHandledAt(state.at)
    if (state.ok) setSelected(new Set())
  }

  const pageIds = rows.map((r) => r.id)
  // Solo cuentan los pedidos visibles: tras un cambio, algunos pueden salir de la vista.
  const visibles = new Set(pageIds)
  const efectivos = [...selected].filter((id) => visibles.has(id))
  const allSelected = pageIds.length > 0 && pageIds.every((id) => selected.has(id))
  const toggle = (id: number) =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(pageIds))

  return (
    <div className="flex flex-col gap-3">
      <form action={formAction} className="flex flex-wrap items-center gap-2 rounded-md border border-outline-variant bg-surface-lowest px-3 py-2" aria-label="Acciones en lote">
        {efectivos.map((id) => (
          <input key={id} type="hidden" name="ids" value={id} />
        ))}
        <span className="text-body-sm text-on-surface-variant">
          {efectivos.length === 0 ? 'Selecciona pedidos para cambiarlos en lote' : `${efectivos.length} seleccionado${efectivos.length === 1 ? '' : 's'}`}
        </span>
        <select name="estado" aria-label="Nuevo estado" defaultValue="enviado" disabled={efectivos.length === 0 || pending} className="h-9 rounded border border-outline-variant bg-surface-lowest px-2 text-body-sm disabled:opacity-50">
          {ESTADOS_MASIVOS.map((e) => (
            <option key={e} value={e}>
              {ESTADO_PEDIDO_INFO[e].paso}
            </option>
          ))}
        </select>
        <button type="submit" disabled={efectivos.length === 0 || pending} className="inline-flex h-9 items-center gap-2 rounded bg-primary px-3 text-label-lg text-on-primary hover:bg-primary-container disabled:opacity-50">
          {pending ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : null}
          Aplicar
        </button>
        {state.message ? (
          <p role="status" className={`text-body-sm ${state.ok ? 'text-success' : 'text-error'}`}>
            {state.message}
          </p>
        ) : null}
      </form>

      {rows.length === 0 ? children : (
      <div className="overflow-x-auto rounded-md border border-outline-variant bg-surface-lowest">
        <table className="w-full min-w-[960px] text-left text-body-sm">
          <thead className="bg-surface-low text-label-md uppercase text-on-surface-variant">
            <tr>
              <th scope="col" className="w-10 px-3 py-2">
                <input type="checkbox" aria-label="Seleccionar todos los pedidos de la página" checked={allSelected} onChange={toggleAll} className="size-4 accent-primary" />
              </th>
              <th scope="col" className="px-3 py-2">Pedido</th>
              <th scope="col" className="px-3 py-2">Cliente</th>
              <th scope="col" className="px-3 py-2">Productos</th>
              <th scope="col" className="px-3 py-2 text-right">Total</th>
              <th scope="col" className="px-3 py-2 text-right">Saldo</th>
              <th scope="col" className="px-3 py-2">Pago</th>
              <th scope="col" className="px-3 py-2">Estado</th>
              <th scope="col" className="px-3 py-2">Entrega</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant">
            {rows.map((r) => {
              const checked = selected.has(r.id)
              return (
                <tr key={r.id} className={checked ? 'bg-info-container/40' : 'hover:bg-surface-low'}>
                  <td className="px-3 py-2 align-top">
                    <input type="checkbox" aria-label={`Seleccionar ${r.codigo}`} checked={checked} onChange={() => toggle(r.id)} className="size-4 accent-primary" />
                  </td>
                  <td className="px-3 py-2 align-top">
                    <Link href={`/admin/pedidos/${r.id}`} className="whitespace-nowrap font-mono text-label-lg text-primary hover:underline">
                      {r.codigo}
                    </Link>
                    <p className="whitespace-nowrap text-on-surface-variant">{r.fechaCompra}</p>
                  </td>
                  <td className="max-w-48 px-3 py-2 align-top">
                    <p className="truncate text-on-surface">{r.cliente}</p>
                    {r.whatsapp ? <p className="text-on-surface-variant tabular-nums">{r.whatsapp}</p> : null}
                  </td>
                  <td className="max-w-72 px-3 py-2 align-top">
                    <ul className="flex flex-col gap-0.5">
                      {r.productos.map((l) => (
                        <li key={l.key} className="flex items-start gap-1 text-on-surface">
                          <span className="tabular-nums text-on-surface-variant">{l.cantidad}×</span>
                          <span className="min-w-0">{l.nombre}</span>
                          {l.nombreOriginal ? (
                            <span title={`Vendido como: ${l.nombreOriginal}`} className="mt-0.5 shrink-0 text-on-surface-variant">
                              <History aria-label={`Vendido como: ${l.nombreOriginal}`} className="size-3.5" />
                            </span>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  </td>
                  <td className="px-3 py-2 text-right align-top tabular-nums text-on-surface">{r.total}</td>
                  <td className="px-3 py-2 text-right align-top tabular-nums">
                    {r.saldo ? <span className="text-label-lg text-on-warning-container">{r.saldo}</span> : <span className="text-on-surface-variant">—</span>}
                  </td>
                  <td className="px-3 py-2 align-top">
                    <div className="flex flex-col items-start gap-1">
                      <Badge tone={ESTADO_PAGO_INFO[r.estadoPago].tone}>{ESTADO_PAGO_INFO[r.estadoPago].label}</Badge>
                      {r.voucher !== 'verificado' ? <Badge tone={VOUCHER_INFO[r.voucher].tone}>{VOUCHER_INFO[r.voucher].label}</Badge> : null}
                      {r.alertaCobranza ? <Badge tone="error" title={r.alertaCobranza}>Revisar cobro</Badge> : null}
                    </div>
                  </td>
                  <td className="px-3 py-2 align-top">
                    <Badge tone={ESTADO_PEDIDO_INFO[r.estado].tone}>{ESTADO_PEDIDO_INFO[r.estado].label}</Badge>
                    {r.seguimiento ? <p className="mt-1 text-on-surface-variant">{r.seguimiento}</p> : null}
                  </td>
                  <td className="max-w-48 px-3 py-2 align-top">
                    <p className="text-on-surface">{ENTREGA_INFO[r.entrega].corto}</p>
                    {r.destino ? <p className="truncate text-on-surface-variant" title={r.destino}>{r.destino}</p> : null}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      )}
    </div>
  )
}
