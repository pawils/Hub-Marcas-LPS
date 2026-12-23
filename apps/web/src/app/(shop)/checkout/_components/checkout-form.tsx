'use client'

import { AlertTriangle, CheckCircle2, Copy, Loader2, Store, Truck } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { formatYmd } from '@/lib/pedidos/domain'
import { guardarCarrito, useCarrito, vaciarCarrito } from '@/lib/tienda/carrito'
import {
  DatosClienteSchema,
  itemsParaPedido,
  normalizarCarrito,
  resumenPago,
  validarVoucher,
  type Aviso,
  type DatosCliente,
  type Linea,
  type ModoPago,
  type ProductoCheckout,
} from '@/lib/tienda/checkout'
import { enlaceWhatsapp, soles } from '@/lib/tienda/marca'
import { CLIENTE_KEY, ClienteGuardadoSchema, ErrorLegacySchema, MpPreferenciaSchema, PedidoCreadoSchema, SeguimientoSchema } from '@/lib/tienda/schema'

export type RetornoMp = { codigo: string; estado: 'approved' | 'pending' | 'failure' }

const API = '/api/negocios/artesanitas'
const PAGO = { numero: '923282069', titular: 'Diana Cecilia Culqui' }
const QR = { yape: '/imagenes/Artesanitas/QR_pago_yape_artesanitas_1.jpeg', plin: '/imagenes/Artesanitas/QR_pago_plin_artesanitas_1.jpg' } as const
const RECOJO = 'Recojo en Local (Taller Trujillo)'

interface Confirmacion {
  codigo: string
  totalCents: number
  pagadoCents: number
  fechaEntrega: string | null
  tipoEntrega: string
  enValidacion: boolean
}

type Errores = Partial<Record<keyof DatosCliente | 'comprobante' | 'general', string>>

const noop = () => () => {}
const useEnCliente = () => useSyncExternalStore(noop, () => true, () => false)

export function CheckoutForm({ productos, mpHabilitado, retornoMp }: { productos: ProductoCheckout[]; mpHabilitado: boolean; retornoMp: RetornoMp | null }) {
  const enCliente = useEnCliente()
  const [confirmacion, setConfirmacion] = useState<Confirmacion | null>(null)
  const retornoOk = retornoMp && retornoMp.estado !== 'failure' ? retornoMp : null

  if (confirmacion) return <PedidoConfirmado c={confirmacion} />
  if (retornoOk) return <RetornoMercadoPago retorno={retornoOk} onListo={setConfirmacion} />
  if (!enCliente) return <div className="mt-6 h-96 animate-pulse rounded-3xl bg-brand-sand" aria-busy="true" aria-label="Cargando tu carrito" />
  return <Formulario productos={productos} mpHabilitado={mpHabilitado} mpFallido={retornoMp?.estado === 'failure'} onConfirmado={setConfirmacion} />
}

function Formulario({
  productos,
  mpHabilitado,
  mpFallido,
  onConfirmado,
}: {
  productos: ProductoCheckout[]
  mpHabilitado: boolean
  mpFallido: boolean
  onConfirmado: (c: Confirmacion) => void
}) {
  const items = useCarrito()
  const catalogo = useMemo(() => new Map(productos.map((p) => [p.slug.toLowerCase(), p])), [productos])
  const { lineas, avisos, carrito } = useMemo(() => normalizarCarrito(items, catalogo), [items, catalogo])
  const [cliente] = useState(() => {
    try {
      const r = ClienteGuardadoSchema.safeParse(JSON.parse(localStorage.getItem(CLIENTE_KEY) ?? '{}'))
      return r.success ? r.data : {}
    } catch {
      return {}
    }
  })
  const [modo, setModo] = useState<ModoPago>('completo')
  const [metodo, setMetodo] = useState<'qr' | 'mercadopago'>('qr')
  const [tipoEntrega, setTipoEntrega] = useState<'local' | 'provincia'>(cliente.tipo_entrega ?? 'local')
  const [errores, setErrores] = useState<Errores>(mpFallido ? { general: 'El pago con Mercado Pago no se completó. Puedes reintentar o pagar con Yape / Plin: tu carrito sigue guardado.' } : {})
  const [enviando, setEnviando] = useState(false)

  const resumen = resumenPago(lineas, modo)
  const reservaPosible = resumenPago(lineas, 'reserva')
  const usaMp = mpHabilitado && metodo === 'mercadopago' && modo === 'completo'

  if (!lineas.length)
    return (
      <div className="mt-6 rounded-3xl bg-white p-8 text-center">
        {avisos.length ? <ListaAvisos avisos={avisos} onActualizar={() => guardarCarrito(carrito)} /> : null}
        <p className="font-serif text-xl text-brand-ink">Tu carrito está vacío</p>
        <Link href="/#catalogo" className="mt-4 inline-flex h-11 items-center rounded-full bg-brand-ink px-6 text-sm font-semibold text-brand-cream hover:bg-brand-terracota">
          Ver el catálogo
        </Link>
      </div>
    )

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (enviando) return
    const fd = new FormData(e.currentTarget)
    const datos = DatosClienteSchema.safeParse(Object.fromEntries(['nombre', 'dni', 'whatsapp', 'tipo_entrega', 'sede_shalom', 'direccion_adicional'].map((k) => [k, fd.get(k) ?? ''])))
    const voucher = fd.get('comprobante')
    const archivo = voucher instanceof File ? voucher : null
    const nuevos: Errores = {}
    if (!datos.success) for (const i of datos.error.issues) nuevos[i.path[0] as keyof DatosCliente] ??= i.message
    if (!usaMp) {
      const v = validarVoucher(archivo)
      if (v) nuevos.comprobante = v
    }
    setErrores(nuevos)
    if (!datos.success || Object.keys(nuevos).length) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
      return
    }
    const d = datos.data
    try {
      localStorage.setItem(CLIENTE_KEY, JSON.stringify({ ...cliente, ...d, modalidad_pago: modo }))
    } catch {
      /* sin almacenamiento: no pasa nada */
    }
    const sede = d.tipo_entrega === 'provincia' ? d.sede_shalom : RECOJO
    setEnviando(true)
    try {
      if (usaMp) await pagarConMercadoPago(lineas, d, sede)
      else {
        const c = await registrarPedido(lineas, modo, d, sede, archivo as File)
        // Con preventa, el servidor guarda hoy si la fecha de campaña ya pasó: se muestra la estimada o "por confirmar".
        onConfirmado(resumen.hayPreventa ? { ...c, fechaEntrega: resumen.entregaPreventa } : c)
      }
    } catch (err) {
      setErrores({ general: err instanceof Error ? err.message : 'No se pudo registrar tu pedido.' })
      setEnviando(false)
    }
  }

  return (
    <form
      onSubmit={enviar}
      onChange={(e) => {
        // Al corregir un campo se retira su error (y el aviso general).
        const objetivo = e.target as EventTarget
        const campo = (objetivo instanceof HTMLInputElement ? objetivo.name : '') as keyof Errores
        if (errores[campo] || errores.general)
          setErrores((prev) => {
            const resto = { ...prev }
            delete resto[campo]
            delete resto.general
            return resto
          })
      }}
      noValidate
      className="mt-6 grid gap-6 lg:grid-cols-[1fr_22rem]">
      <div className="flex flex-col gap-6">
        {avisos.length ? <ListaAvisos avisos={avisos} onActualizar={() => guardarCarrito(carrito)} /> : null}
        {errores.general ? (
          <p role="alert" className="flex gap-2 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" /> {errores.general}
          </p>
        ) : null}

        <Seccion n={1} titulo="Tus datos">
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo nombre="nombre" label="Nombre y apellidos" error={errores.nombre} className="sm:col-span-2">
              {(p) => <input {...p} autoComplete="name" defaultValue={cliente.nombre} maxLength={120} />}
            </Campo>
            <Campo nombre="dni" label="DNI" error={errores.dni} ayuda="8 dígitos, para tu comprobante y el envío">
              {(p) => <input {...p} inputMode="numeric" autoComplete="off" defaultValue={cliente.dni} maxLength={8} />}
            </Campo>
            <Campo nombre="whatsapp" label="Celular / WhatsApp" error={errores.whatsapp} ayuda="Te escribimos por aquí">
              {(p) => <input {...p} type="tel" inputMode="tel" autoComplete="tel-national" defaultValue={cliente.whatsapp} maxLength={15} />}
            </Campo>
          </div>
        </Seccion>

        <Seccion n={2} titulo="Entrega">
          <fieldset>
            <legend className="sr-only">Cómo recibes tu pedido</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <Opcion name="tipo_entrega" value="local" checked={tipoEntrega === 'local'} onChange={() => setTipoEntrega('local')} icono={<Store aria-hidden="true" className="size-5" />} titulo="Recojo en el taller (Trujillo)">
                Gratis. Lunes a sábado de 9:30 a. m. a 1:00 p. m. y de 3:00 p. m. a 7:00 p. m.
              </Opcion>
              <Opcion name="tipo_entrega" value="provincia" checked={tipoEntrega === 'provincia'} onChange={() => setTipoEntrega('provincia')} icono={<Truck aria-hidden="true" className="size-5" />} titulo="Envío a todo el Perú (Shalom)">
                El flete lo pagas al recoger en la agencia. Llega unos 2 días hábiles después del despacho.
              </Opcion>
            </div>
          </fieldset>
          {tipoEntrega === 'provincia' ? (
            <Campo nombre="sede_shalom" label="Agencia Shalom (o courier) y sede de destino" error={errores.sede_shalom} className="mt-4" ayuda="Ej.: Shalom, Lima – Av. Javier Prado Este">
              {(p) => <input {...p} defaultValue={cliente.sede_shalom} maxLength={160} />}
            </Campo>
          ) : null}
          <Campo nombre="direccion_adicional" label="Nota para tu pedido (opcional)" error={errores.direccion_adicional} className="mt-4">
            {(p) => <input {...p} defaultValue={cliente.direccion_adicional} maxLength={200} />}
          </Campo>
        </Seccion>

        <Seccion n={3} titulo="Pago">
          {resumen.hayPreventa ? (
            <fieldset className="mb-5">
              <legend className="mb-2 text-sm font-semibold text-brand-ink">Tu pedido incluye piezas en preventa. ¿Cómo quieres pagar?</legend>
              <div className="grid gap-3">
                <Opcion name="modo_pago" value="completo" checked={modo === 'completo'} onChange={() => setModo('completo')} titulo={`Pagar el 100 % ahora · ${soles(reservaPosible.totalCents)}`} destacado="Recomendado">
                  Listo y sin saldos pendientes: al estar tus piezas, solo las recoges o te las enviamos.
                </Opcion>
                <Opcion name="modo_pago" value="reserva" checked={modo === 'reserva'} onChange={() => setModo('reserva')} titulo={`Reservar hoy con ${soles(reservaPosible.hoyCents)}`}>
                  S/ 30 por pieza en preventa{resumen.mixto ? ' (las piezas en stock se pagan completas)' : ''}. Pagas el saldo de {soles(reservaPosible.saldoCents)} al recibir tus piezas.
                </Opcion>
              </div>
            </fieldset>
          ) : null}

          {mpHabilitado && modo === 'completo' ? (
            <fieldset className="mb-5">
              <legend className="mb-2 text-sm font-semibold text-brand-ink">Método de pago</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                <Opcion name="metodo" value="qr" checked={metodo === 'qr'} onChange={() => setMetodo('qr')} titulo="Yape o Plin">
                  Escaneas el QR y adjuntas la captura.
                </Opcion>
                <Opcion name="metodo" value="mercadopago" checked={metodo === 'mercadopago'} onChange={() => setMetodo('mercadopago')} titulo="Tarjeta (Mercado Pago)">
                  Te llevamos a la pasarela segura de Mercado Pago.
                </Opcion>
              </div>
            </fieldset>
          ) : null}

          {usaMp ? (
            <p className="rounded-2xl bg-brand-sand/60 p-4 text-sm text-brand-ink">
              Al confirmar te llevamos a Mercado Pago para pagar {soles(resumen.hoyCents)} con tarjeta. Al terminar vuelves aquí con tu código de pedido.
            </p>
          ) : (
            <PagoQr montoCents={resumen.hoyCents} error={errores.comprobante} />
          )}
        </Seccion>
      </div>

      <aside aria-label="Resumen del pedido" className="lg:sticky lg:top-32 lg:self-start">
        <div className="flex flex-col gap-4 rounded-3xl border border-brand-sand bg-white p-5">
          <h2 className="font-serif text-xl text-brand-ink">Tu pedido</h2>
          <ul className="flex flex-col gap-3">
            {lineas.map((l) => (
              <LineaResumen key={l.producto.slug} l={l} modo={modo} />
            ))}
          </ul>
          <dl className="flex flex-col gap-1.5 border-t border-brand-sand pt-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-brand-muted">Total ({resumen.piezas} {resumen.piezas === 1 ? 'pieza' : 'piezas'})</dt>
              <dd className="tabular-nums">{soles(resumen.totalCents)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-brand-muted">Envío</dt>
              <dd>{tipoEntrega === 'local' ? 'Gratis' : 'Pago en destino'}</dd>
            </div>
            <div className="flex justify-between text-base font-semibold text-brand-ink">
              <dt>Pagas hoy</dt>
              <dd className="tabular-nums">{soles(resumen.hoyCents)}</dd>
            </div>
            {resumen.saldoCents > 0 ? (
              <div className="flex justify-between text-brand-terracota">
                <dt>Saldo al recibir</dt>
                <dd className="tabular-nums">{soles(resumen.saldoCents)}</dd>
              </div>
            ) : null}
          </dl>
          {resumen.hayPreventa ? (
            <p className="rounded-xl bg-brand-cream p-3 text-xs text-brand-muted">
              {resumen.mixto ? 'Entregamos todo tu pedido junto cuando estén listas las piezas en preventa' : 'Piezas en preventa'}
              {resumen.entregaPreventa ? ` (entrega estimada: ${formatYmd(resumen.entregaPreventa)}).` : '; te confirmamos la fecha por WhatsApp.'}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={enviando}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-brand-terracota text-sm font-semibold text-white hover:bg-brand-ink disabled:cursor-wait disabled:opacity-70"
          >
            {enviando ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : null}
            {enviando ? 'Enviando…' : usaMp ? `Pagar ${soles(resumen.hoyCents)} con tarjeta` : `Confirmar pedido · ${soles(resumen.hoyCents)}`}
          </button>
          <p className="text-center text-xs text-brand-muted">
            Al confirmar aceptas que te contactemos por WhatsApp sobre este pedido. ¿Algún problema? Usa nuestro{' '}
            <a href="/libro-de-reclamaciones" className="underline">
              Libro de Reclamaciones
            </a>
            .
          </p>
        </div>
      </aside>
    </form>
  )
}

/* ── Envío al legacy (mismo endpoint y formato que la tienda actual) ── */

async function mensajeDeError(res: Response, porDefecto: string): Promise<string> {
  if (res.status === 429) return 'Hiciste varios intentos seguidos. Espera unos minutos y vuelve a intentarlo.'
  const r = ErrorLegacySchema.safeParse(await res.json().catch(() => null))
  return r.success ? r.data.message : porDefecto
}

async function registrarPedido(lineas: Linea[], modo: ModoPago, d: DatosCliente, sede: string, voucher: File): Promise<Confirmacion> {
  const items = itemsParaPedido(lineas, modo)
  const fd = new FormData()
  fd.append('modalidad_pago', modo)
  fd.append('items', JSON.stringify(items))
  fd.append('producto_slug', items[0].slug)
  fd.append('cantidad', String(items.reduce((n, i) => n + i.cantidad, 0)))
  fd.append('nombre', d.nombre)
  fd.append('dni', d.dni)
  fd.append('whatsapp', d.whatsapp)
  fd.append('tipo_entrega', d.tipo_entrega)
  fd.append('sede_shalom', sede)
  if (d.direccion_adicional) fd.append('direccion_adicional', d.direccion_adicional)
  fd.append('comprobante', voucher)

  let res: Response
  try {
    res = await fetch(`${API}/pedidos`, { method: 'POST', body: fd })
  } catch {
    throw new Error('No pudimos conectar con la tienda. Revisa tu conexión. Si ya enviaste el pago, escríbenos por WhatsApp antes de reintentar para no duplicar tu pedido.')
  }
  if (!res.ok) throw new Error(await mensajeDeError(res, 'No se pudo registrar tu pedido. Revisa los datos e intenta de nuevo.'))
  const r = PedidoCreadoSchema.safeParse(await res.json().catch(() => null))
  if (!r.success) throw new Error('Tu pedido pudo haberse registrado, pero no recibimos la confirmación. Escríbenos por WhatsApp antes de reintentar.')
  vaciarCarrito()
  const p = r.data.pedido
  return {
    codigo: p.codigo_pedido,
    totalCents: Math.round(p.precio_total * 100),
    pagadoCents: Math.round(p.monto_pagado * 100),
    fechaEntrega: p.fecha_entrega ? p.fecha_entrega.slice(0, 10) : null,
    tipoEntrega: p.tipo_entrega,
    enValidacion: true,
  }
}

const MP_HOST = /(^|\.)mercadopago\.com(\.[a-z]{2})?$/i

async function pagarConMercadoPago(lineas: Linea[], d: DatosCliente, sede: string) {
  const items = itemsParaPedido(lineas, 'completo')
  const res = await fetch(`${API}/checkout/mercadopago`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      items,
      producto_slug: items[0].slug,
      nombre: d.nombre,
      dni: d.dni,
      whatsapp: d.whatsapp,
      tipo_entrega: d.tipo_entrega,
      sede_shalom: sede,
      direccion_adicional: d.direccion_adicional,
    }),
  }).catch(() => null)
  if (!res) throw new Error('No pudimos conectar con la pasarela de pago. Intenta de nuevo.')
  if (!res.ok) throw new Error(await mensajeDeError(res, 'No se pudo iniciar el pago con Mercado Pago.'))
  const r = MpPreferenciaSchema.safeParse(await res.json().catch(() => null))
  if (!r.success || !MP_HOST.test(new URL(r.data.init_point).hostname)) throw new Error('No se pudo iniciar el pago con Mercado Pago.')
  window.location.assign(r.data.init_point)
}

/* ── Vistas ── */

function RetornoMercadoPago({ retorno, onListo }: { retorno: RetornoMp; onListo: (c: Confirmacion) => void }) {
  const [error, setError] = useState(false)
  useEffect(() => {
    let vivo = true
    fetch(`${API}/pedidos/seguimiento?codigo=${encodeURIComponent(retorno.codigo)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const p = SeguimientoSchema.safeParse(data).data?.pedidos[0]
        if (!vivo) return
        if (!p) return setError(true)
        if (retorno.estado === 'approved') vaciarCarrito()
        onListo({
          codigo: p.codigo_pedido,
          totalCents: Math.round(p.producto_precio * 100),
          pagadoCents: Math.round(p.monto_pagado * 100),
          fechaEntrega: p.fecha_entrega ? p.fecha_entrega.slice(0, 10) : null,
          tipoEntrega: p.tipo_entrega,
          enValidacion: retorno.estado === 'pending' || p.monto_pagado <= 0,
        })
      })
      .catch(() => vivo && setError(true))
    return () => {
      vivo = false
    }
  }, [retorno, onListo])
  return error ? (
    <p role="alert" className="mt-6 rounded-2xl bg-white p-6 text-brand-ink">
      Recibimos tu pago con el código <strong>{retorno.codigo}</strong>. No pudimos mostrar el detalle ahora: revísalo en{' '}
      <a href={`/seguimiento?codigo=${encodeURIComponent(retorno.codigo)}`} className="text-brand-terracota underline">
        Rastrear pedido
      </a>
      .
    </p>
  ) : (
    <div className="mt-6 h-64 animate-pulse rounded-3xl bg-brand-sand" aria-busy="true" aria-label="Confirmando tu pago" />
  )
}

function PedidoConfirmado({ c }: { c: Confirmacion }) {
  const saldo = Math.max(0, c.totalCents - c.pagadoCents)
  const [copiado, setCopiado] = useState(false)
  useEffect(() => window.scrollTo({ top: 0 }), [])
  return (
    <section aria-labelledby="ok-titulo" className="mx-auto mt-6 flex max-w-2xl flex-col gap-5 rounded-3xl bg-white p-6 sm:p-8">
      <div className="flex items-start gap-3">
        <CheckCircle2 aria-hidden="true" className="size-8 shrink-0 text-brand-teal" />
        <div>
          <h2 id="ok-titulo" className="font-serif text-2xl text-brand-ink">
            ¡Recibimos tu pedido!
          </h2>
          <p className="mt-1 text-sm text-brand-muted">
            {c.enValidacion ? 'Validamos tu pago y te escribimos por WhatsApp para confirmarlo.' : 'Tu pago fue aprobado.'} Guarda tu código para rastrear tu pedido.
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-brand-cream p-4">
        <div>
          <p className="text-xs uppercase tracking-wider text-brand-muted">Código de pedido</p>
          <p className="font-mono text-2xl font-semibold text-brand-terracota">{c.codigo}</p>
        </div>
        <button
          type="button"
          onClick={() => navigator.clipboard?.writeText(c.codigo).then(() => setCopiado(true), () => undefined)}
          className="inline-flex h-10 items-center gap-2 rounded-full border border-brand-beige px-4 text-sm hover:border-brand-terracota print:hidden"
        >
          <Copy aria-hidden="true" className="size-4" /> <span aria-live="polite">{copiado ? '¡Copiado!' : 'Copiar'}</span>
        </button>
      </div>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-brand-muted">Total del pedido</dt>
          <dd className="font-semibold tabular-nums">{soles(c.totalCents)}</dd>
        </div>
        <div>
          <dt className="text-brand-muted">{c.enValidacion ? 'Pago enviado' : 'Pagado'}</dt>
          <dd className="font-semibold tabular-nums">{soles(c.pagadoCents)}</dd>
        </div>
        {saldo > 0 ? (
          <div>
            <dt className="text-brand-muted">Saldo al recibir</dt>
            <dd className="font-semibold tabular-nums text-brand-terracota">{soles(saldo)}</dd>
          </div>
        ) : null}
        <div>
          <dt className="text-brand-muted">Entrega</dt>
          <dd>
            {c.tipoEntrega === 'provincia' ? 'Envío Shalom' : 'Recojo en el taller'}
            {c.fechaEntrega ? ` · ${formatYmd(c.fechaEntrega)}` : ' · fecha por confirmar'}
          </dd>
        </div>
      </dl>
      <div className="flex flex-wrap gap-3 print:hidden">
        <a href={`/seguimiento?codigo=${encodeURIComponent(c.codigo)}`} className="inline-flex h-11 items-center rounded-full bg-brand-ink px-5 text-sm font-semibold text-brand-cream hover:bg-brand-terracota">
          Rastrear mi pedido
        </a>
        <a
          href={enlaceWhatsapp(`Hola Artesanitas, acabo de hacer mi pedido ${c.codigo} desde la web.`)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-11 items-center rounded-full border border-brand-ink px-5 text-sm font-semibold text-brand-ink hover:bg-brand-sand"
        >
          Avisar por WhatsApp
        </a>
        <button type="button" onClick={() => window.print()} className="inline-flex h-11 items-center rounded-full px-5 text-sm text-brand-muted underline hover:text-brand-ink">
          Imprimir / guardar PDF
        </button>
      </div>
    </section>
  )
}

function PagoQr({ montoCents, error }: { montoCents: number; error?: string }) {
  const [billetera, setBilletera] = useState<keyof typeof QR>('yape')
  const [copiado, setCopiado] = useState(false)
  return (
    <div className="grid gap-5 sm:grid-cols-[13rem_1fr]">
      <div className="flex flex-col items-center gap-2">
        <div className="inline-flex rounded-full bg-brand-sand p-1 text-xs font-semibold" role="group" aria-label="Billetera">
          {(['yape', 'plin'] as const).map((b) => (
            <button
              key={b}
              type="button"
              aria-pressed={billetera === b}
              onClick={() => setBilletera(b)}
              className="rounded-full px-4 py-1.5 capitalize aria-pressed:bg-brand-ink aria-pressed:text-brand-cream"
            >
              {b}
            </button>
          ))}
        </div>
        <div className="relative size-52 overflow-hidden rounded-2xl border border-brand-sand bg-white">
          <Image src={QR[billetera]} alt={`Código QR de ${billetera === 'yape' ? 'Yape' : 'Plin'} de ${PAGO.titular}`} fill sizes="208px" className="object-contain" />
        </div>
      </div>
      <div className="flex flex-col gap-3 text-sm">
        <p className="text-brand-ink">
          Paga <strong className="text-lg tabular-nums">{soles(montoCents)}</strong> por Yape o Plin a <strong>{PAGO.titular}</strong>.
        </p>
        <p className="flex flex-wrap items-center gap-2">
          <span className="text-brand-muted">Número:</span>
          <span className="font-mono text-base font-semibold tabular-nums">{PAGO.numero}</span>
          <button
            type="button"
            onClick={() => navigator.clipboard?.writeText(PAGO.numero).then(() => setCopiado(true), () => undefined)}
            className="rounded-full border border-brand-beige px-3 py-1 text-xs hover:border-brand-terracota"
          >
            <span aria-live="polite">{copiado ? '¡Copiado!' : 'Copiar'}</span>
          </button>
        </p>
        <div>
          <label htmlFor="comprobante" className="block font-semibold text-brand-ink">
            Captura de tu pago
          </label>
          <p id="comprobante-ayuda" className="text-xs text-brand-muted">
            Imagen JPG, PNG o WEBP de hasta 5 MB.
          </p>
          <input
            id="comprobante"
            name="comprobante"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif"
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={error ? 'comprobante-error comprobante-ayuda' : 'comprobante-ayuda'}
            className="mt-2 block w-full rounded-xl border border-dashed border-brand-beige bg-brand-cream p-3 text-sm file:mr-3 file:rounded-full file:border-0 file:bg-brand-ink file:px-4 file:py-2 file:text-xs file:font-semibold file:text-brand-cream aria-[invalid=true]:border-red-600"
          />
          {error ? (
            <p id="comprobante-error" className="mt-1 text-xs text-red-700">
              {error}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  )
}

function LineaResumen({ l, modo }: { l: Linea; modo: ModoPago }) {
  const p = l.producto
  return (
    <li className="flex gap-3">
      <div className="relative h-16 w-14 shrink-0 overflow-hidden rounded-lg bg-brand-sand">
        {/* eslint-disable-next-line @next/next/no-img-element -- miniatura ya cargada en el catálogo */}
        <img src={p.imagen || '/imagenes/Artesanitas/logo_artesanitas.peru.jpg'} alt="" className="size-full object-cover" />
      </div>
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-medium leading-snug text-brand-ink">{p.nombre}</p>
        <p className="text-xs text-brand-muted">
          {l.cantidad} × {soles(p.precioCents)}
          {p.preventa ? ` · preventa${modo === 'reserva' ? ' (reserva)' : ''}` : ''}
        </p>
      </div>
      <p className="text-sm tabular-nums">{soles(p.precioCents * l.cantidad)}</p>
    </li>
  )
}

function ListaAvisos({ avisos, onActualizar }: { avisos: Aviso[]; onActualizar: () => void }) {
  const texto = (a: Aviso) => {
    switch (a.tipo) {
      case 'no-disponible':
        return `${a.nombre} ya no está disponible y se quitó de tu pedido.`
      case 'agotado':
        return `${a.nombre} se agotó y se quitó de tu pedido.`
      case 'cantidad':
        return `${a.nombre}: solo quedan ${a.maximo}; ajustamos la cantidad.`
      case 'precio':
        return `${a.nombre} cambió de precio: ahora ${soles(a.ahoraCents)} (antes ${soles(a.antesCents)}).`
    }
  }
  return (
    <div role="status" className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-left text-sm text-amber-900">
      <ul className="list-disc space-y-1 pl-5">
        {avisos.map((a, i) => (
          <li key={i}>{texto(a)}</li>
        ))}
      </ul>
      <button type="button" onClick={onActualizar} className="mt-2 text-xs font-semibold underline">
        Entendido, actualizar mi carrito
      </button>
    </div>
  )
}

function Seccion({ n, titulo, children }: { n: number; titulo: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`paso-${n}`} className="rounded-3xl border border-brand-sand bg-white p-5 sm:p-6">
      <h2 id={`paso-${n}`} className="mb-4 flex items-center gap-2 font-serif text-xl text-brand-ink">
        <span aria-hidden="true" className="grid size-7 place-items-center rounded-full bg-brand-ink font-sans text-sm text-brand-cream">
          {n}
        </span>
        {titulo}
      </h2>
      {children}
    </section>
  )
}

type PropsInput = { id: string; name: string; 'aria-invalid'?: 'true'; 'aria-describedby'?: string; className: string }

function Campo({ nombre, label, error, ayuda, className = '', children }: { nombre: string; label: string; error?: string; ayuda?: string; className?: string; children: (p: PropsInput) => React.ReactNode }) {
  const describe = [error ? `${nombre}-error` : '', ayuda ? `${nombre}-ayuda` : ''].filter(Boolean).join(' ')
  return (
    <div className={className}>
      <label htmlFor={nombre} className="block text-sm font-semibold text-brand-ink">
        {label}
      </label>
      {ayuda ? (
        <p id={`${nombre}-ayuda`} className="text-xs text-brand-muted">
          {ayuda}
        </p>
      ) : null}
      {children({
        id: nombre,
        name: nombre,
        'aria-invalid': error ? 'true' : undefined,
        'aria-describedby': describe || undefined,
        className:
          'mt-1.5 h-11 w-full rounded-xl border border-brand-beige bg-white px-3 text-sm focus:border-brand-terracota focus:outline-none aria-[invalid=true]:border-red-600',
      })}
      {error ? (
        <p id={`${nombre}-error`} className="mt-1 text-xs text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  )
}

function Opcion({
  name,
  value,
  checked,
  onChange,
  titulo,
  icono,
  destacado,
  children,
}: {
  name: string
  value: string
  checked: boolean
  onChange: () => void
  titulo: string
  icono?: React.ReactNode
  destacado?: string
  children: React.ReactNode
}) {
  return (
    <label className="flex cursor-pointer gap-3 rounded-2xl border-2 border-brand-sand p-4 text-sm has-checked:border-brand-terracota has-checked:bg-brand-terracota/5 has-focus-visible:ring-2 has-focus-visible:ring-brand-terracota">
      <input type="radio" name={name} value={value} checked={checked} onChange={onChange} className="mt-1 accent-brand-terracota" />
      <span className="flex flex-col gap-1">
        <span className="flex flex-wrap items-center gap-2 font-semibold text-brand-ink">
          {icono}
          {titulo}
          {destacado ? <span className="rounded-full bg-brand-teal px-2 py-0.5 text-[11px] font-semibold text-white">{destacado}</span> : null}
        </span>
        <span className="text-brand-muted">{children}</span>
      </span>
    </label>
  )
}
