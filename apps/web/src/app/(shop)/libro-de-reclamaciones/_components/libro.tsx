'use client'

import { Loader2, Printer, Search, Send } from 'lucide-react'
import { useRef, useState } from 'react'
import { ErrorLegacySchema } from '@/lib/tienda/schema'
import {
  erroresHoja,
  formDataHoja,
  HojaRespuestaSchema,
  normalizarNumeroHoja,
  TIPOS_DOC,
  validarEvidencia,
  type CampoHoja,
  type HojaPublica,
  type TipoDoc,
} from '@/lib/tienda/reclamaciones'
import { HojaOficial, TextoLegal } from './hoja-oficial'

const API = '/api/negocios/artesanitas/reclamaciones'
type Proveedor = { razon_social: string; ruc: string; direccion_fiscal: string; codigo_establecimiento: string } | null
type Errores = Partial<Record<CampoHoja | 'evidencia' | 'general', string>>

const INPUT =
  'mt-1.5 w-full rounded-xl border border-brand-beige bg-white px-3 text-sm focus:border-brand-terracota focus:outline-none aria-[invalid=true]:border-red-600'

async function mensajeError(res: Response, porDefecto: string): Promise<string> {
  if (res.status === 429) return 'Hiciste demasiados intentos seguidos. Espera unos minutos y vuelve a intentarlo.'
  const m = ErrorLegacySchema.safeParse(await res.json().catch(() => null))
  return m.success ? m.data.message : porDefecto
}

export function Libro({ proveedor }: { proveedor: Proveedor }) {
  const [tab, setTab] = useState<'registrar' | 'consultar'>('registrar')
  const tabs = [
    { id: 'registrar', label: 'Registrar reclamo o queja' },
    { id: 'consultar', label: 'Consultar mi hoja' },
  ] as const
  return (
    <div className="mt-6">
      <div role="tablist" aria-label="Libro de Reclamaciones" className="flex gap-1 rounded-full bg-brand-sand p-1 print:hidden">
        {tabs.map((t) => (
          <button
            key={t.id}
            id={`tab-${t.id}`}
            role="tab"
            type="button"
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            onClick={() => setTab(t.id)}
            className="h-10 flex-1 rounded-full text-sm font-semibold text-brand-muted aria-selected:bg-white aria-selected:text-brand-ink"
          >
            {t.label}
          </button>
        ))}
      </div>
      <div id="panel-registrar" role="tabpanel" aria-labelledby="tab-registrar" hidden={tab !== 'registrar'} className="mt-6">
        <Registrar proveedor={proveedor} />
      </div>
      <div id="panel-consultar" role="tabpanel" aria-labelledby="tab-consultar" hidden={tab !== 'consultar'} className="mt-6">
        <Consultar />
      </div>
    </div>
  )
}

function Registrar({ proveedor }: { proveedor: Proveedor }) {
  const [errores, setErrores] = useState<Errores>({})
  const [enviando, setEnviando] = useState(false)
  const [hoja, setHoja] = useState<HojaPublica | null>(null)
  const [menor, setMenor] = useState(false)
  const [tipoDoc, setTipoDoc] = useState<TipoDoc>('DNI')
  const formRef = useRef<HTMLFormElement>(null)

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const evidencia = fd.get('evidencia')
    const archivo = evidencia instanceof File && evidencia.size > 0 ? evidencia : null
    const raw = Object.fromEntries([...fd.entries()].filter(([k]) => k !== 'evidencia').map(([k, v]) => [k, String(v)]))
    const r = erroresHoja({ ...raw, es_menor_edad: fd.get('es_menor_edad') === 'on', acepta_declaracion: fd.get('acepta_declaracion') === 'on' })
    const errEv = validarEvidencia(archivo)
    if (!r.ok || errEv) {
      const errs: Errores = { ...(r.ok ? {} : r.errores), ...(errEv ? { evidencia: errEv } : {}) }
      setErrores(errs)
      const primero = Object.keys(errs)[0]
      formRef.current?.querySelector<HTMLElement>(`[name="${primero}"]`)?.focus()
      return
    }
    setErrores({})
    setEnviando(true)
    try {
      const res = await fetch(API, { method: 'POST', body: formDataHoja(r.datos, archivo) })
      if (!res.ok) return setErrores({ general: await mensajeError(res, 'No se pudo registrar tu hoja. Intenta nuevamente.') })
      const ok = HojaRespuestaSchema.safeParse(await res.json().catch(() => null))
      if (!ok.success) return setErrores({ general: 'Tu hoja se envió, pero no pudimos mostrar la constancia. Escríbenos por WhatsApp.' })
      setHoja(ok.data.hoja)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch {
      setErrores({ general: 'No pudimos conectar. Revisa tu conexión e intenta de nuevo.' })
    } finally {
      setEnviando(false)
    }
  }

  if (hoja) {
    return (
      <div className="flex flex-col gap-4">
        <div role="status" className="rounded-2xl bg-brand-teal/10 p-4 text-sm text-brand-ink print:hidden">
          <p className="font-semibold">Registramos tu Hoja de Reclamación N.º {hoja.numero_hoja}.</p>
          <p className="mt-1 text-brand-muted">
            Te enviamos la constancia a {hoja.consumidor_email}. Guárdala: puedes consultarla cuando quieras con este número y tu documento.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => window.print()} className="inline-flex h-10 items-center gap-2 rounded-full bg-brand-ink px-4 text-sm font-semibold text-brand-cream hover:bg-brand-terracota">
              <Printer aria-hidden="true" className="size-4" /> Imprimir o guardar en PDF
            </button>
            <button
              type="button"
              onClick={() => {
                setHoja(null)
                setMenor(false)
              }}
              className="inline-flex h-10 items-center rounded-full border border-brand-ink px-4 text-sm font-semibold text-brand-ink hover:bg-white"
            >
              Registrar otra hoja
            </button>
          </div>
        </div>
        <HojaOficial hoja={hoja} />
      </div>
    )
  }

  const limpiar = (e: React.FormEvent<HTMLFormElement>) => {
    const t = e.target
    const nombre = t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement ? (t.name as keyof Errores) : null
    if (nombre && (errores[nombre] || errores.general)) {
      setErrores((prev) => {
        const resto = { ...prev }
        delete resto[nombre]
        delete resto.general
        return resto
      })
    }
  }

  return (
    <form ref={formRef} noValidate onSubmit={enviar} onChange={limpiar} className="flex flex-col gap-6">
      <section aria-labelledby="sec-proveedor" className="rounded-2xl bg-brand-sand/60 p-4 text-sm">
        <h2 id="sec-proveedor" className="text-xs font-semibold uppercase tracking-wider text-brand-muted">
          Proveedor
        </h2>
        {proveedor ? (
          <dl className="mt-2 grid gap-1 sm:grid-cols-2">
            <div>
              <dt className="inline text-brand-muted">Razón social: </dt>
              <dd className="inline font-semibold">{proveedor.razon_social}</dd>
            </div>
            <div>
              <dt className="inline text-brand-muted">RUC: </dt>
              <dd className="inline font-semibold">{proveedor.ruc || 'No especificado'}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="inline text-brand-muted">Domicilio: </dt>
              <dd className="inline">{proveedor.direccion_fiscal}</dd>
            </div>
          </dl>
        ) : (
          <p className="mt-2 text-brand-muted">Los datos del proveedor se incluirán en tu constancia al enviar.</p>
        )}
        <p className="mt-2 text-xs text-brand-muted">El número de hoja y la fecha se asignan al enviar.</p>
      </section>

      <Bloque n={1} titulo="Tus datos">
        <Campo nombre="consumidor_nombre" label="Nombres y apellidos" error={errores.consumidor_nombre} className="sm:col-span-2">
          {(p) => <input {...p} autoComplete="name" maxLength={160} className={`${INPUT} h-11`} />}
        </Campo>
        <Campo nombre="consumidor_tipo_doc" label="Tipo de documento" error={errores.consumidor_tipo_doc}>
          {(p) => (
            <select {...p} value={tipoDoc} onChange={(e) => setTipoDoc(e.target.value as TipoDoc)} className={`${INPUT} h-11`}>
              {TIPOS_DOC.map((t) => (
                <option key={t} value={t}>
                  {{ DNI: 'DNI', CE: 'Carné de extranjería', PASAPORTE: 'Pasaporte', RUC: 'RUC' }[t]}
                </option>
              ))}
            </select>
          )}
        </Campo>
        <Campo nombre="consumidor_num_doc" label="Número de documento" error={errores.consumidor_num_doc}>
          {(p) => <input {...p} inputMode={tipoDoc === 'DNI' || tipoDoc === 'RUC' ? 'numeric' : 'text'} maxLength={tipoDoc === 'DNI' ? 8 : tipoDoc === 'RUC' ? 11 : 20} autoComplete="off" className={`${INPUT} h-11`} />}
        </Campo>
        <Campo nombre="consumidor_telefono" label="Teléfono o celular" error={errores.consumidor_telefono}>
          {(p) => <input {...p} type="tel" inputMode="tel" autoComplete="tel" maxLength={25} className={`${INPUT} h-11`} />}
        </Campo>
        <Campo nombre="consumidor_email" label="Correo electrónico" ayuda="Ahí te llegan la constancia y nuestra respuesta." error={errores.consumidor_email}>
          {(p) => <input {...p} type="email" inputMode="email" autoComplete="email" maxLength={160} spellCheck={false} className={`${INPUT} h-11`} />}
        </Campo>
        <Campo nombre="consumidor_domicilio" label="Domicilio" ayuda="Dirección, distrito, provincia y departamento." error={errores.consumidor_domicilio} className="sm:col-span-2">
          {(p) => <input {...p} autoComplete="street-address" maxLength={240} className={`${INPUT} h-11`} />}
        </Campo>
        <Campo nombre="codigo_pedido_ref" label="Código de pedido (opcional)" ayuda="Si tu caso es sobre un pedido, ej. DAP-1226-0108." error={errores.codigo_pedido_ref}>
          {(p) => <input {...p} maxLength={40} autoComplete="off" className={`${INPUT} h-11 uppercase`} />}
        </Campo>
        <label className="flex items-start gap-2 self-end text-sm sm:pb-2.5">
          <input type="checkbox" name="es_menor_edad" checked={menor} onChange={(e) => setMenor(e.target.checked)} className="mt-0.5 size-4 accent-brand-terracota" />
          Soy menor de edad (lo presenta mi padre, madre o representante)
        </label>
        {menor ? (
          <>
            <Campo nombre="apoderado_nombre" label="Nombre del padre, madre o representante" error={errores.apoderado_nombre}>
              {(p) => <input {...p} maxLength={160} className={`${INPUT} h-11`} />}
            </Campo>
            <Campo nombre="apoderado_documento" label="Su documento (opcional)" error={errores.apoderado_documento}>
              {(p) => <input {...p} maxLength={40} className={`${INPUT} h-11`} />}
            </Campo>
          </>
        ) : null}
      </Bloque>

      <Bloque n={2} titulo="Producto o servicio">
        <Grupo nombre="tipo_bien" legend="¿Sobre qué es tu caso?" error={errores.tipo_bien} className="sm:col-span-2">
          <Opcion name="tipo_bien" value="producto" titulo="Producto">
            Tazas, piezas de cerámica, sets personalizados.
          </Opcion>
          <Opcion name="tipo_bien" value="servicio" titulo="Servicio">
            Talleres, cumpleaños, envío o atención.
          </Opcion>
        </Grupo>
        <Campo nombre="monto_reclamado" label="Monto reclamado en S/ (opcional)" error={errores.monto_reclamado}>
          {(p) => <input {...p} inputMode="decimal" placeholder="0.00" maxLength={9} className={`${INPUT} h-11`} />}
        </Campo>
        <Campo nombre="descripcion_bien" label="Descripción" ayuda="Ej. 1 taza Rapunzel morada + envío Shalom a Lima." error={errores.descripcion_bien}>
          {(p) => <input {...p} maxLength={1500} className={`${INPUT} h-11`} />}
        </Campo>
      </Bloque>

      <Bloque n={3} titulo="Detalle">
        <Grupo nombre="tipo_reclamacion" legend="Tipo" error={errores.tipo_reclamacion} className="sm:col-span-2">
          <Opcion name="tipo_reclamacion" value="reclamo" titulo="Reclamo">
            Disconformidad con el producto o servicio.
          </Opcion>
          <Opcion name="tipo_reclamacion" value="queja" titulo="Queja">
            Malestar con la atención, no con el producto o servicio.
          </Opcion>
        </Grupo>
        <Campo nombre="detalle_reclamacion" label="¿Qué pasó?" ayuda="Cuenta los hechos, fechas y piezas involucradas." error={errores.detalle_reclamacion} className="sm:col-span-2">
          {(p) => <textarea {...p} rows={5} maxLength={4000} className={`${INPUT} py-2`} />}
        </Campo>
        <Campo nombre="pedido_consumidor" label="¿Qué solución pides?" ayuda="Ej. cambio de pieza, devolución, explicación." error={errores.pedido_consumidor} className="sm:col-span-2">
          {(p) => <textarea {...p} rows={3} maxLength={2500} className={`${INPUT} py-2`} />}
        </Campo>
        <Campo nombre="evidencia" label="Foto o captura (opcional)" ayuda="JPG, PNG, WEBP o HEIC, hasta 5 MB." error={errores.evidencia} className="sm:col-span-2">
          {(p) => <input {...p} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" className={`${INPUT} py-2 file:mr-3 file:rounded-full file:border-0 file:bg-brand-sand file:px-3 file:py-1 file:text-sm`} />}
        </Campo>
      </Bloque>

      <div className="flex flex-col gap-3 rounded-2xl bg-white p-4">
        <TextoLegal className="text-xs text-brand-muted" />
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            name="acepta_declaracion"
            aria-invalid={errores.acepta_declaracion ? 'true' : undefined}
            aria-describedby={errores.acepta_declaracion ? 'acepta-error' : undefined}
            className="mt-0.5 size-4 accent-brand-terracota"
          />
          Declaro que los datos son verdaderos y acepto recibir la constancia y la respuesta en el correo indicado.
        </label>
        {errores.acepta_declaracion ? (
          <p id="acepta-error" className="text-xs text-red-700">
            {errores.acepta_declaracion}
          </p>
        ) : null}
      </div>

      {errores.general ? (
        <p role="alert" className="rounded-2xl bg-white p-4 text-sm text-red-800">
          {errores.general}
        </p>
      ) : Object.keys(errores).length ? (
        <p role="alert" className="text-sm text-red-800">
          Revisa los campos marcados.
        </p>
      ) : null}

      <button type="submit" disabled={enviando} className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-brand-ink px-6 font-semibold text-brand-cream hover:bg-brand-terracota disabled:opacity-70 sm:self-start">
        {enviando ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Send aria-hidden="true" className="size-4" />}
        {enviando ? 'Enviando…' : 'Enviar hoja de reclamación'}
      </button>
    </form>
  )
}

function Consultar() {
  const [estado, setEstado] = useState<{ tipo: 'inicio' | 'buscando' } | { tipo: 'error'; mensaje: string } | { tipo: 'ok'; hoja: HojaPublica }>({ tipo: 'inicio' })
  async function buscar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const numero = normalizarNumeroHoja(String(fd.get('numero_hoja') ?? ''))
    const doc = String(fd.get('num_doc') ?? '').trim()
    if (!numero || doc.length < 5) return setEstado({ tipo: 'error', mensaje: 'Ingresa el número de hoja (ej. 000000001-2026) y tu documento.' })
    setEstado({ tipo: 'buscando' })
    try {
      const res = await fetch(`${API}/consulta?numero_hoja=${encodeURIComponent(numero)}&num_doc=${encodeURIComponent(doc)}`)
      if (!res.ok) return setEstado({ tipo: 'error', mensaje: await mensajeError(res, 'No pudimos consultar tu hoja.') })
      const r = HojaRespuestaSchema.safeParse(await res.json().catch(() => null))
      setEstado(r.success ? { tipo: 'ok', hoja: r.data.hoja } : { tipo: 'error', mensaje: 'No pudimos leer tu hoja. Intenta de nuevo.' })
    } catch {
      setEstado({ tipo: 'error', mensaje: 'No pudimos conectar. Revisa tu conexión e intenta de nuevo.' })
    }
  }
  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={buscar} noValidate className="grid gap-3 rounded-2xl bg-white p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end print:hidden">
        <label className="text-sm font-semibold text-brand-ink">
          Número de hoja
          <input name="numero_hoja" required maxLength={24} placeholder="000000001-2026" autoComplete="off" className={`${INPUT} h-11 font-normal`} />
        </label>
        <label className="text-sm font-semibold text-brand-ink">
          Tu documento
          <input name="num_doc" required maxLength={25} autoComplete="off" className={`${INPUT} h-11 font-normal`} />
        </label>
        <button type="submit" disabled={estado.tipo === 'buscando'} className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-brand-ink px-5 text-sm font-semibold text-brand-cream hover:bg-brand-terracota disabled:opacity-70">
          {estado.tipo === 'buscando' ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Search aria-hidden="true" className="size-4" />}
          Consultar
        </button>
      </form>
      {estado.tipo === 'error' ? (
        <p role="alert" className="rounded-2xl bg-white p-4 text-sm text-red-800">
          {estado.mensaje}
        </p>
      ) : null}
      {estado.tipo === 'ok' ? (
        <>
          <button type="button" onClick={() => window.print()} className="inline-flex h-10 items-center gap-2 self-start rounded-full border border-brand-ink px-4 text-sm font-semibold text-brand-ink hover:bg-white print:hidden">
            <Printer aria-hidden="true" className="size-4" /> Imprimir o guardar en PDF
          </button>
          <HojaOficial hoja={estado.hoja} />
        </>
      ) : null}
    </div>
  )
}

function Bloque({ n, titulo, children }: { n: number; titulo: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`bloque-${n}`} className="rounded-2xl bg-white p-4 sm:p-5">
      <h2 id={`bloque-${n}`} className="flex items-center gap-2 font-serif text-xl text-brand-ink">
        <span aria-hidden="true" className="grid size-7 place-items-center rounded-full bg-brand-terracota font-sans text-sm font-semibold text-white">
          {n}
        </span>
        {titulo}
      </h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  )
}

type PropsInput = { id: string; name: string; 'aria-invalid'?: 'true'; 'aria-describedby'?: string }

function Campo({ nombre, label, error, ayuda, className = '', children }: { nombre: string; label: string; error?: string; ayuda?: string; className?: string; children: (p: PropsInput) => React.ReactNode }) {
  const describe = [ayuda ? `${nombre}-ayuda` : '', error ? `${nombre}-error` : ''].filter(Boolean).join(' ')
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
      {children({ id: nombre, name: nombre, 'aria-invalid': error ? 'true' : undefined, 'aria-describedby': describe || undefined })}
      {error ? (
        <p id={`${nombre}-error`} className="mt-1 text-xs text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  )
}

function Grupo({ nombre, legend, error, className = '', children }: { nombre: string; legend: string; error?: string; className?: string; children: React.ReactNode }) {
  return (
    <fieldset className={className} aria-describedby={error ? `${nombre}-error` : undefined}>
      <legend className="text-sm font-semibold text-brand-ink">{legend}</legend>
      <div className="mt-1.5 grid gap-2 sm:grid-cols-2">{children}</div>
      {error ? (
        <p id={`${nombre}-error`} className="mt-1 text-xs text-red-700">
          {error}
        </p>
      ) : null}
    </fieldset>
  )
}

function Opcion({ name, value, titulo, children }: { name: string; value: string; titulo: string; children: React.ReactNode }) {
  return (
    <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-brand-beige bg-white p-3 text-sm has-checked:border-brand-terracota has-checked:bg-brand-terracota/5">
      <input type="radio" name={name} value={value} className="mt-1 accent-brand-terracota" />
      <span>
        <span className="block font-semibold text-brand-ink">{titulo}</span>
        <span className="text-xs text-brand-muted">{children}</span>
      </span>
    </label>
  )
}
