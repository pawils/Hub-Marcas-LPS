'use client'

import { LoaderCircle } from 'lucide-react'
import { startTransition, useActionState, useState, type FormEvent } from 'react'
import { actualizarPago, cambiarEstado, guardarNotas, registrarDespacho, type ActionState } from '@/lib/pedidos/actions'
import { ESTADO_PAGO_INFO, ESTADO_PEDIDO_INFO } from '@/lib/pedidos/labels'
import { ESTADOS_PAGO, ESTADOS_PEDIDO, type EstadoPago, type EstadoPedido } from '@/lib/pedidos/schema'

const initial: ActionState = {}
const inputCls = 'h-9 w-full rounded border border-outline-variant bg-surface-lowest px-2 text-body-md text-on-surface focus:border-primary'
const labelCls = 'flex flex-col gap-1 text-label-md text-on-surface'

/**
 * React 19 reinicia el formulario tras cada acción. En formularios con estado
 * controlado eso desincroniza lo que se ve con lo que se envía; este submit
 * manual envía la acción sin reiniciar los campos.
 */
function submitSinReset(action: (fd: FormData) => void) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    startTransition(() => action(fd))
  }
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-md border border-outline-variant bg-surface-lowest p-4">
      <h2 className="mb-3 font-display text-title-sm text-on-surface">{title}</h2>
      {children}
    </section>
  )
}

function Submit({ pending, children, variant = 'primary' }: { pending: boolean; children: React.ReactNode; variant?: 'primary' | 'danger' }) {
  const cls = variant === 'danger' ? 'bg-error text-on-error hover:opacity-90' : 'bg-primary text-on-primary hover:bg-primary-container'
  return (
    <button type="submit" disabled={pending} className={`inline-flex h-9 items-center justify-center gap-2 rounded px-3 text-label-lg disabled:opacity-60 ${cls}`}>
      {pending ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : null}
      {children}
    </button>
  )
}

function Feedback({ state }: { state: ActionState }) {
  if (!state.message) return null
  return (
    <p role="status" className={`text-body-sm ${state.ok ? 'text-success' : 'text-error'}`}>
      {state.message}
    </p>
  )
}

export function EstadoForm({ id, estado }: { id: number; estado: EstadoPedido }) {
  const [state, action, pending] = useActionState(cambiarEstado, initial)
  const [value, setValue] = useState<EstadoPedido>(estado)
  return (
    <Card title="Estado del pedido">
      <form onSubmit={submitSinReset(action)} className="flex flex-col gap-3">
        <input type="hidden" name="id" value={id} />
        <label className={labelCls}>
          Estado
          <select name="estado" value={value} onChange={(e) => setValue(e.target.value as EstadoPedido)} className={inputCls}>
            {ESTADOS_PEDIDO.map((e) => (
              <option key={e} value={e}>
                {ESTADO_PEDIDO_INFO[e].paso}
              </option>
            ))}
          </select>
        </label>
        {value === 'cancelado' && estado !== 'cancelado' ? (
          <label className="flex items-start gap-2 rounded bg-error-container p-2 text-body-sm text-on-error-container">
            <input type="checkbox" name="confirmar" value="si" className="mt-0.5 size-4 accent-error" />
            Confirmo que quiero cancelar este pedido.
          </label>
        ) : null}
        <Submit pending={pending} variant={value === 'cancelado' ? 'danger' : 'primary'}>
          Guardar estado
        </Submit>
        <Feedback state={state} />
      </form>
    </Card>
  )
}

export function DespachoForm({ id, empresa, guia }: { id: number; empresa: string | null; guia: string | null }) {
  const [state, action, pending] = useActionState(registrarDespacho, initial)
  return (
    <Card title="Despacho">
      <form action={action} className="flex flex-col gap-3">
        <input type="hidden" name="id" value={id} />
        <label className={labelCls}>
          Empresa de envío
          <input name="empresa" defaultValue={empresa ?? 'Shalom'} required maxLength={60} className={inputCls} />
        </label>
        <label className={labelCls}>
          N.° de guía / orden de servicio
          <input name="guia" defaultValue={guia ?? ''} maxLength={60} className={`${inputCls} font-mono`} />
        </label>
        <Submit pending={pending}>Marcar como enviado</Submit>
        <p className="text-body-sm text-on-surface-variant">El cliente recibe una notificación si activó los avisos.</p>
        <Feedback state={state} />
      </form>
    </Card>
  )
}

export function PagoForm({ id, estadoPago, pagado, total }: { id: number; estadoPago: EstadoPago; pagado: number; total: number }) {
  const [state, action, pending] = useActionState(actualizarPago, initial)
  const [estado, setEstado] = useState<EstadoPago>(estadoPago)
  const [monto, setMonto] = useState(pagado.toFixed(2))
  return (
    <Card title="Registrar pago">
      <form onSubmit={submitSinReset(action)} className="flex flex-col gap-3">
        <input type="hidden" name="id" value={id} />
        <label className={labelCls}>
          Estado de pago
          <select
            name="estado_pago"
            value={estado}
            onChange={(e) => {
              const next = e.target.value as EstadoPago
              setEstado(next)
              // Sugerencias coherentes; el monto sigue siendo editable.
              if (next === 'completo') setMonto(total.toFixed(2))
              if (next === 'pendiente') setMonto('0.00')
            }}
            className={inputCls}
          >
            {ESTADOS_PAGO.map((e) => (
              <option key={e} value={e}>
                {ESTADO_PAGO_INFO[e].label}
              </option>
            ))}
          </select>
        </label>
        <label className={labelCls}>
          Monto pagado acumulado (S/)
          <input
            name="monto"
            type="number"
            inputMode="decimal"
            min="0"
            max="100000"
            step="0.01"
            value={monto}
            onChange={(e) => setMonto(e.target.value)}
            className={`${inputCls} tabular-nums`}
          />
        </label>
        <p className="text-body-sm text-on-surface-variant">Total del pedido con envío: S/ {total.toFixed(2)}</p>
        <Submit pending={pending}>Guardar pago</Submit>
        <Feedback state={state} />
      </form>
    </Card>
  )
}

export function NotasForm({ id, notas }: { id: number; notas: string | null }) {
  const [state, action, pending] = useActionState(guardarNotas, initial)
  return (
    <Card title="Notas internas">
      <form action={action} className="flex flex-col gap-3">
        <input type="hidden" name="id" value={id} />
        <textarea
          name="notas"
          defaultValue={notas ?? ''}
          rows={4}
          maxLength={2000}
          aria-label="Notas internas"
          className="w-full rounded border border-outline-variant bg-surface-lowest p-2 text-body-md text-on-surface focus:border-primary"
        />
        <Submit pending={pending}>Guardar notas</Submit>
        <Feedback state={state} />
      </form>
    </Card>
  )
}
