'use client'

import { Bell, Check, Copy, CreditCard, ExternalLink, Loader2, Search } from 'lucide-react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { formatYmd } from '@/lib/pedidos/domain'
import { enlaceWhatsapp, soles } from '@/lib/tienda/marca'
import { ErrorLegacySchema, MpPreferenciaSchema } from '@/lib/tienda/schema'
import { ETAPAS, etapaActual, normalizarConsulta, RespuestaSeguimientoSchema, type PedidoSeguimiento } from '@/lib/tienda/seguimiento'

const API = '/api/negocios/artesanitas'
type Estado = { tipo: 'inicio' } | { tipo: 'buscando' } | { tipo: 'error'; mensaje: string } | { tipo: 'ok'; pedidos: PedidoSeguimiento[] }

export function Rastreo() {
  const params = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const inicial = params.get('codigo') ?? params.get('dni') ?? params.get('q') ?? ''
  const [valor, setValor] = useState(inicial)
  const [estado, setEstado] = useState<Estado>({ tipo: 'inicio' })
  const auto = useRef(false)

  async function buscar(raw: string) {
    const c = normalizarConsulta(raw)
    if (!c.ok) return setEstado({ tipo: 'error', mensaje: c.error })
    setEstado({ tipo: 'buscando' })
    // Solo el código va a la URL (para compartirla); el DNI no se expone.
    router.replace(c.tipo === 'codigo' ? `${pathname}?codigo=${encodeURIComponent(c.q)}` : pathname, { scroll: false })
    try {
      const res = await fetch(`${API}/pedidos/seguimiento?q=${encodeURIComponent(c.q)}`)
      if (res.status === 429) return setEstado({ tipo: 'error', mensaje: 'Hiciste muchas consultas seguidas. Espera unos minutos y vuelve a intentarlo.' })
      const data: unknown = await res.json().catch(() => null)
      if (!res.ok) {
        const m = ErrorLegacySchema.safeParse(data)
        return setEstado({ tipo: 'error', mensaje: res.status === 404 ? 'No encontramos pedidos con ese código o DNI. Revisa los datos.' : m.success ? m.data.message : 'No pudimos consultar tu pedido.' })
      }
      const r = RespuestaSeguimientoSchema.safeParse(data)
      if (!r.success || !r.data.pedidos.length) return setEstado({ tipo: 'error', mensaje: 'No encontramos pedidos con ese código o DNI.' })
      setEstado({ tipo: 'ok', pedidos: r.data.pedidos })
    } catch {
      setEstado({ tipo: 'error', mensaje: 'No pudimos conectar. Revisa tu conexión e intenta de nuevo.' })
    }
  }

  useEffect(() => {
    if (auto.current || !inicial) return
    auto.current = true
    void buscar(inicial)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo la consulta inicial de la URL
  }, [])

  return (
    <div className="mt-6 flex flex-col gap-6">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault()
          void buscar(valor)
        }}
        className="flex flex-col gap-2 sm:flex-row"
      >
        <label htmlFor="consulta" className="sr-only">
          Código de pedido o DNI
        </label>
        <input
          id="consulta"
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          maxLength={40}
          autoComplete="off"
          placeholder="Código (DAP-1226-0138) o DNI"
          aria-invalid={estado.tipo === 'error' ? 'true' : undefined}
          aria-describedby={estado.tipo === 'error' ? 'consulta-error' : undefined}
          className="h-12 flex-1 rounded-full border border-brand-beige bg-white px-5 text-sm uppercase placeholder:normal-case focus:border-brand-terracota focus:outline-none"
        />
        <button type="submit" disabled={estado.tipo === 'buscando'} className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-brand-ink px-6 text-sm font-semibold text-brand-cream hover:bg-brand-terracota disabled:opacity-70">
          {estado.tipo === 'buscando' ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Search aria-hidden="true" className="size-4" />}
          Consultar
        </button>
      </form>
      {estado.tipo === 'error' ? (
        <p id="consulta-error" role="alert" className="rounded-2xl bg-white p-4 text-sm text-red-800">
          {estado.mensaje}
        </p>
      ) : null}
      {estado.tipo === 'buscando' ? <div className="h-64 animate-pulse rounded-3xl bg-brand-sand" aria-busy="true" aria-label="Buscando tu pedido" /> : null}
      {estado.tipo === 'ok' ? (
        <div className="flex flex-col gap-6" aria-live="polite">
          {estado.pedidos.length > 1 ? <p className="text-sm text-brand-muted">Encontramos {estado.pedidos.length} pedidos con ese DNI.</p> : null}
          {estado.pedidos.map((p) => (
            <TarjetaPedido key={p.codigo_pedido} p={p} />
          ))}
        </div>
      ) : null}
    </div>
  )
}

function TarjetaPedido({ p }: { p: PedidoSeguimiento }) {
  const actual = etapaActual(p)
  const saldo = Math.max(0, Math.round(p.saldo_pendiente * 100))
  const items = p.items.length ? p.items : [{ nombre: p.producto_nombre ?? 'Pedido', cantidad: p.cantidad, precio: p.producto_precio / Math.max(1, p.cantidad) }]
  const local = p.tipo_entrega === 'recojo_local'
  const [copiado, setCopiado] = useState(false)
  return (
    <article aria-labelledby={`ped-${p.codigo_pedido}`} className="overflow-hidden rounded-3xl border border-brand-sand bg-white">
      <header className="flex flex-wrap items-center justify-between gap-3 bg-brand-ink px-5 py-4 text-brand-cream sm:px-6">
        <div>
          <p className="text-xs uppercase tracking-wider text-brand-beige">Código de pedido</p>
          <h2 id={`ped-${p.codigo_pedido}`} className="flex items-center gap-2 font-mono text-xl font-semibold">
            {p.codigo_pedido}
            <button type="button" onClick={() => navigator.clipboard?.writeText(p.codigo_pedido).then(() => setCopiado(true), () => undefined)} className="rounded-full bg-white/15 px-2.5 py-1 font-sans text-xs font-normal hover:bg-white/25">
              <Copy aria-hidden="true" className="mr-1 inline size-3" />
              <span aria-live="polite">{copiado ? '¡Copiado!' : 'Copiar'}</span>
            </button>
          </h2>
        </div>
        <div className="text-sm sm:text-right">
          <p className="text-xs uppercase tracking-wider text-brand-beige">Entrega estimada</p>
          <p className="font-semibold">{p.fecha_entrega ? formatYmd(p.fecha_entrega.slice(0, 10)) : 'Por confirmar'}</p>
        </div>
      </header>

      <div className="flex flex-col gap-6 p-5 sm:p-6">
        {actual === null ? (
          <p className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            Este pedido figura como cancelado. Si crees que es un error, escríbenos por WhatsApp con tu código {p.codigo_pedido}.
          </p>
        ) : (
          <ol className="grid gap-2 sm:grid-cols-5" aria-label="Etapas del pedido">
            {ETAPAS.map((e, i) => {
              const hecho = i < actual || actual === 4
              const enCurso = i === actual && actual !== 4
              return (
                <li
                  key={e.titulo}
                  aria-current={enCurso ? 'step' : undefined}
                  className={`rounded-2xl border p-3 text-sm ${enCurso ? 'border-2 border-brand-terracota bg-brand-terracota/5' : hecho ? 'border-brand-teal/30 bg-brand-teal/5' : 'border-brand-sand bg-brand-cream/60 text-brand-muted'}`}
                >
                  <span aria-hidden="true" className={`grid size-6 place-items-center rounded-full text-xs font-semibold ${enCurso ? 'bg-brand-terracota text-white' : hecho ? 'bg-brand-teal text-white' : 'bg-brand-beige text-brand-ink'}`}>
                    {hecho ? <Check className="size-3.5" /> : i + 1}
                  </span>
                  <p className="mt-2 font-semibold text-brand-ink">
                    {e.titulo}
                    <span className="sr-only">{hecho ? ' (completada)' : enCurso ? ' (etapa actual)' : ' (pendiente)'}</span>
                  </p>
                  <p className="mt-1 text-xs text-brand-muted">{e.detalle}</p>
                </li>
              )
            })}
          </ol>
        )}

        {p.guia_envio ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-brand-sand/60 p-4">
            <div>
              <p className="text-xs uppercase tracking-wider text-brand-muted">Guía de envío · {p.empresa_envio || 'Shalom'}</p>
              <p className="font-mono text-lg font-semibold text-brand-ink">{p.guia_envio}</p>
              <p className="text-xs text-brand-muted">Destino: {[p.ciudad_destino, p.sede_shalom].filter(Boolean).join(' · ') || 'por confirmar'}</p>
            </div>
            {(p.empresa_envio || 'Shalom').toLowerCase().includes('shalom') ? (
              <a href="https://rastrea.shalom.pe/" target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center gap-1.5 rounded-full bg-brand-ink px-4 text-sm font-semibold text-brand-cream hover:bg-brand-terracota">
                Rastrear en Shalom <ExternalLink aria-hidden="true" className="size-3.5" />
              </a>
            ) : null}
          </div>
        ) : null}

        <div className="grid gap-4 md:grid-cols-2">
          <section aria-label="Piezas" className="rounded-2xl bg-brand-cream p-4 text-sm">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-brand-muted">Piezas</h3>
            <ul className="mt-2 divide-y divide-brand-sand">
              {items.map((it, i) => (
                <li key={i} className="flex justify-between gap-3 py-2">
                  <span>
                    <span className="font-semibold text-brand-terracota">{it.cantidad}×</span> {it.nombre}
                  </span>
                  <span className="tabular-nums text-brand-muted">{soles(Math.round(it.precio * 100) * it.cantidad)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 border-t border-brand-beige pt-2 text-xs text-brand-muted">
              {local ? 'Recojo en el taller de Trujillo' : `Envío ${p.empresa_envio || 'Shalom'}${p.sede_shalom ? ` · ${p.sede_shalom}` : ''}`}
            </p>
          </section>
          <section aria-label="Pagos" className="flex flex-col gap-3 rounded-2xl bg-brand-cream p-4 text-sm">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-brand-muted">Pagos</h3>
            <dl className="flex flex-col gap-1.5">
              <div className="flex justify-between">
                <dt className="text-brand-muted">Total</dt>
                <dd className="tabular-nums">{soles(Math.round(p.producto_precio * 100))}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-brand-muted">Pagado</dt>
                <dd className="tabular-nums text-brand-teal">{soles(Math.round(p.monto_pagado * 100))}</dd>
              </div>
              <div className="flex justify-between border-t border-brand-beige pt-1.5 font-semibold">
                <dt>Saldo pendiente</dt>
                <dd className={saldo > 0 ? 'tabular-nums text-brand-terracota' : 'text-brand-teal'}>{saldo > 0 ? soles(saldo) : '¡Pagado al 100 %!'}</dd>
              </div>
              {saldo > 0 ? <p className="text-xs text-brand-ink">Preparamos y despachamos tu pedido cuando el saldo esté pagado al 100 %.</p> : null}
              {!local ? <p className="text-xs text-brand-muted">El flete de Shalom se paga al recoger en la agencia.</p> : null}
            </dl>
            <div className="mt-auto flex flex-col gap-2">
              {p.mp_habilitado && saldo > 0 ? <PagarSaldo codigo={p.codigo_pedido} saldoCents={saldo} /> : null}
              <AlertasPush codigo={p.codigo_pedido} />
              <a
                href={enlaceWhatsapp(`Hola Artesanitas, consulto por mi pedido ${p.codigo_pedido}.`)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center justify-center rounded-full border border-brand-ink text-sm font-semibold text-brand-ink hover:bg-white"
              >
                Consultar por WhatsApp
              </a>
            </div>
          </section>
        </div>
      </div>
    </article>
  )
}

const MP_HOST = /(^|\.)mercadopago\.com(\.[a-z]{2})?$/i

function PagarSaldo({ codigo, saldoCents }: { codigo: string; saldoCents: number }) {
  const [estado, setEstado] = useState<'listo' | 'cargando' | 'error'>('listo')
  async function pagar() {
    setEstado('cargando')
    try {
      const res = await fetch(`${API}/pedidos/${encodeURIComponent(codigo)}/checkout-mp`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tipo_cobro: 'saldo' }) })
      const r = MpPreferenciaSchema.pick({ init_point: true }).safeParse(await res.json().catch(() => null))
      if (!res.ok || !r.success || !MP_HOST.test(new URL(r.data.init_point).hostname)) throw new Error()
      window.location.assign(r.data.init_point)
    } catch {
      setEstado('error')
    }
  }
  return (
    <>
      <button type="button" onClick={pagar} disabled={estado === 'cargando'} className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-brand-terracota text-sm font-semibold text-white hover:bg-brand-ink disabled:opacity-70">
        <CreditCard aria-hidden="true" className="size-4" /> Pagar saldo de {soles(saldoCents)} con tarjeta
      </button>
      {estado === 'error' ? (
        <p role="alert" className="text-xs text-red-700">
          No se pudo iniciar el pago. Intenta de nuevo o escríbenos por WhatsApp.
        </p>
      ) : null}
    </>
  )
}

function base64UrlAUint8(b64: string): Uint8Array<ArrayBuffer> {
  const normal = (b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(normal)
  const out = new Uint8Array(new ArrayBuffer(bin.length))
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

/** Avisos del navegador cuando el pedido cambia de etapa (service worker /sw.js del legacy). */
function AlertasPush({ codigo }: { codigo: string }) {
  const [estado, setEstado] = useState<'listo' | 'cargando' | 'activo' | 'denegado' | 'error'>('listo')
  const soportado = typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
  if (!soportado) return null
  async function activar() {
    setEstado('cargando')
    try {
      if ((await Notification.requestPermission()) !== 'granted') return setEstado('denegado')
      const reg = await navigator.serviceWorker.register('/sw.js')
      let sub = await reg.pushManager.getSubscription()
      if (!sub) {
        const k = (await fetch(`${API}/push/vapid-public-key`).then((r) => r.json())) as { publicKey?: unknown }
        if (typeof k.publicKey !== 'string' || !k.publicKey) throw new Error('sin clave')
        sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64UrlAUint8(k.publicKey) })
      }
      const res = await fetch(`${API}/push/subscribe`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rol: 'comprador', codigo_pedido: codigo, subscription: sub.toJSON() }) })
      setEstado(res.ok ? 'activo' : 'error')
    } catch {
      setEstado('error')
    }
  }
  const texto = { listo: 'Avisarme cuando avance', cargando: 'Activando…', activo: 'Avisos activados en este dispositivo', denegado: 'Permiso de notificaciones denegado', error: 'No se pudieron activar los avisos' }[estado]
  return (
    <button type="button" onClick={activar} disabled={estado === 'cargando' || estado === 'activo'} className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-brand-ink text-sm font-semibold text-brand-cream hover:bg-brand-terracota disabled:opacity-80">
      <Bell aria-hidden="true" className="size-4" /> <span aria-live="polite">{texto}</span>
    </button>
  )
}
