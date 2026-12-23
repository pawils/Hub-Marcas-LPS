'use client'

import { CheckCircle2, Loader2, Plus, X } from 'lucide-react'
import { useState } from 'react'
import { formatYmd } from '@/lib/pedidos/domain'
import { ADELANTO_TALLER_CENTS, formDataInscripcion, validarInscripcion, type CampoInscripcion, type TallerPublico } from '@/lib/tienda/experiencias'
import { enlaceWhatsapp, soles } from '@/lib/tienda/marca'
import { conversion } from '@/lib/tienda/pixel'
import { ErrorLegacySchema } from '@/lib/tienda/schema'
import { PagoQr } from '../../_components/pago-qr'

type Errores = Partial<Record<CampoInscripcion | 'general', string>>
const INPUT = 'mt-1.5 h-11 w-full rounded-xl border border-brand-beige bg-white px-3 text-sm focus:border-brand-terracota focus:outline-none aria-[invalid=true]:border-red-600'

export function FormInscripcion({ talleres, inicial }: { talleres: TallerPublico[]; inicial: number | null }) {
  const [tallerId, setTallerId] = useState<number | null>(inicial)
  const [acompanantes, setAcompanantes] = useState<string[]>([''])
  const [modo, setModo] = useState<'total' | 'adelanto'>('total')
  const [errores, setErrores] = useState<Errores>({})
  const [enviando, setEnviando] = useState(false)
  const [listo, setListo] = useState<{ taller: TallerPublico; nombre: string; montoCents: number } | null>(null)

  const taller = talleres.find((t) => t.id === tallerId)
  const precio = taller?.precioCents ?? null
  const puedeAdelanto = precio !== null && precio > ADELANTO_TALLER_CENTS
  const montoCents = precio === null ? ADELANTO_TALLER_CENTS : modo === 'adelanto' && puedeAdelanto ? ADELANTO_TALLER_CENTS : precio

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const archivo = fd.get('comprobante')
    const comprobante = archivo instanceof File && archivo.size > 0 ? archivo : null
    const r = validarInscripcion(
      { taller_id: fd.get('taller_id'), nombre: fd.get('nombre'), edad: fd.get('edad'), whatsapp: fd.get('whatsapp'), acompanantes: taller?.paraNinos ? acompanantes : [] },
      taller,
      comprobante,
    )
    if (!r.ok) {
      setErrores(r.errores)
      const primero = Object.keys(r.errores)[0]
      e.currentTarget.querySelector<HTMLElement>(primero === 'acompanantes' ? '[name="acompanante"]' : `[name="${primero}"]`)?.focus()
      return
    }
    setErrores({})
    setEnviando(true)
    try {
      const res = await fetch('/api/negocios/artesanitas/inscripciones', { method: 'POST', body: formDataInscripcion(r.datos, comprobante!) })
      if (!res.ok) {
        const m = ErrorLegacySchema.safeParse(await res.json().catch(() => null))
        return setErrores({ general: res.status === 429 ? 'Hiciste varios intentos seguidos. Espera 15 minutos o escríbenos por WhatsApp.' : m.success ? m.data.message : 'No se pudo registrar tu inscripción. Intenta de nuevo.' })
      }
      conversion('Lead', { content_name: taller!.nombre, value: montoCents / 100, currency: 'PEN' })
      setListo({ taller: taller!, nombre: r.datos.nombre, montoCents })
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch {
      setErrores({ general: 'No pudimos conectar. Revisa tu conexión e intenta de nuevo.' })
    } finally {
      setEnviando(false)
    }
  }

  if (listo)
    return (
      <section role="status" className="mt-6 rounded-3xl bg-white p-6">
        <CheckCircle2 aria-hidden="true" className="size-10 text-brand-teal" />
        <h2 className="mt-3 font-serif text-2xl text-brand-ink">¡Inscripción registrada!</h2>
        <p className="mt-2 text-brand-muted">
          {listo.nombre}, recibimos tu inscripción a <strong className="text-brand-ink">{listo.taller.nombre}</strong> ({formatYmd(listo.taller.fecha)}
          {listo.taller.hora ? `, ${listo.taller.hora}` : ''}). Revisaremos tu pago de {soles(listo.montoCents)} y te confirmaremos el cupo por WhatsApp.
        </p>
        <a
          href={enlaceWhatsapp(`Hola Artesanitas, me inscribí en "${listo.taller.nombre}" (${formatYmd(listo.taller.fecha)}) a nombre de ${listo.nombre} y pagué ${soles(listo.montoCents)}.`)}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-5 inline-flex h-11 items-center rounded-full bg-brand-ink px-5 text-sm font-semibold text-brand-cream hover:bg-brand-terracota"
        >
          Avisar por WhatsApp
        </a>
      </section>
    )

  const quitarError = (k: keyof Errores) =>
    errores[k] || errores.general
      ? setErrores((prev) => {
          const resto = { ...prev }
          delete resto[k]
          delete resto.general
          return resto
        })
      : undefined

  return (
    <form
      noValidate
      onSubmit={enviar}
      onChange={(e) => {
        const t = e.target
        if (t instanceof HTMLInputElement || t instanceof HTMLSelectElement) quitarError((t.name === 'acompanante' ? 'acompanantes' : t.name) as keyof Errores)
      }}
      className="mt-6 flex flex-col gap-6"
    >
      <section aria-labelledby="paso-1" className="rounded-3xl bg-white p-5">
        <h2 id="paso-1" className="font-serif text-xl text-brand-ink">
          1. Tus datos
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Campo id="taller_id" label="Taller" error={errores.taller_id} className="sm:col-span-2">
            {(p) => (
              <select {...p} value={tallerId ?? ''} onChange={(e) => setTallerId(Number(e.target.value) || null)} className={INPUT}>
                <option value="" disabled>
                  Elige el taller
                </option>
                {talleres.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nombre} · {formatYmd(t.fecha)}
                    {t.precioCents ? ` · ${soles(t.precioCents)}` : ''}
                  </option>
                ))}
              </select>
            )}
          </Campo>
          <Campo id="nombre" label="Nombre completo" ayuda={taller?.paraNinos ? 'De la niña o niño que participa.' : undefined} error={errores.nombre} className="sm:col-span-2">
            {(p) => <input {...p} autoComplete="name" maxLength={100} className={INPUT} />}
          </Campo>
          <Campo id="edad" label="Edad" error={errores.edad}>
            {(p) => <input {...p} inputMode="numeric" maxLength={3} className={INPUT} />}
          </Campo>
          <Campo id="whatsapp" label="WhatsApp" error={errores.whatsapp}>
            {(p) => <input {...p} type="tel" inputMode="tel" autoComplete="tel" placeholder="987 654 321" maxLength={16} className={INPUT} />}
          </Campo>
          {taller?.paraNinos ? (
            <fieldset className="sm:col-span-2" aria-describedby={errores.acompanantes ? 'acompanantes-error' : 'acompanantes-ayuda'}>
              <legend className="text-sm font-semibold text-brand-ink">Acompañantes</legend>
              <p id="acompanantes-ayuda" className="text-xs text-brand-muted">
                Mamá, papá o la persona adulta que acompaña (hasta 10).
              </p>
              <ul className="mt-1.5 flex flex-col gap-2">
                {acompanantes.map((a, i) => (
                  <li key={i} className="flex gap-2">
                    <input
                      name="acompanante"
                      aria-label={`Acompañante ${i + 1}`}
                      aria-invalid={errores.acompanantes && i === 0 ? 'true' : undefined}
                      value={a}
                      maxLength={100}
                      onChange={(e) => setAcompanantes((prev) => prev.map((x, j) => (j === i ? e.target.value : x)))}
                      className={`${INPUT} mt-0`}
                    />
                    {i > 0 ? (
                      <button type="button" onClick={() => setAcompanantes((prev) => prev.filter((_, j) => j !== i))} aria-label={`Quitar acompañante ${i + 1}`} className="grid size-11 shrink-0 place-items-center rounded-xl border border-brand-beige hover:border-brand-terracota">
                        <X aria-hidden="true" className="size-4" />
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
              {acompanantes.length < 10 ? (
                <button type="button" onClick={() => setAcompanantes((prev) => [...prev, ''])} className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-brand-terracota hover:underline">
                  <Plus aria-hidden="true" className="size-4" /> Agregar otra persona
                </button>
              ) : null}
              {errores.acompanantes ? (
                <p id="acompanantes-error" className="mt-1 text-xs text-red-700">
                  {errores.acompanantes}
                </p>
              ) : null}
            </fieldset>
          ) : null}
        </div>
      </section>

      <section aria-labelledby="paso-2" className="rounded-3xl bg-white p-5">
        <h2 id="paso-2" className="font-serif text-xl text-brand-ink">
          2. Pago
        </h2>
        {!taller ? (
          <p className="mt-2 text-sm text-brand-muted">Elige un taller para ver el monto.</p>
        ) : (
          <>
            {puedeAdelanto ? (
              <fieldset className="mt-4 grid gap-2 sm:grid-cols-2">
                <legend className="sr-only">¿Cuánto pagas hoy?</legend>
                <Opcion checked={modo === 'total'} onChange={() => setModo('total')} titulo={`Pagar el total: ${soles(precio)}`} destacado="Recomendado">
                  Tu cupo queda listo y no pagas nada el día del taller.
                </Opcion>
                <Opcion checked={modo === 'adelanto'} onChange={() => setModo('adelanto')} titulo={`Separar con ${soles(ADELANTO_TALLER_CENTS)}`}>
                  Pagas el saldo de {soles(precio - ADELANTO_TALLER_CENTS)} el día del taller.
                </Opcion>
              </fieldset>
            ) : precio === null ? (
              <p className="mt-2 text-sm text-brand-muted">Separa tu cupo con {soles(ADELANTO_TALLER_CENTS)}; te confirmamos el precio por WhatsApp.</p>
            ) : null}
            <div className="mt-5">
              <PagoQr montoCents={montoCents} error={errores.comprobante} />
            </div>
          </>
        )}
      </section>

      {errores.general ? (
        <p role="alert" className="rounded-2xl bg-white p-4 text-sm text-red-800">
          {errores.general}
        </p>
      ) : Object.keys(errores).length ? (
        <p role="alert" className="text-sm text-red-800">
          Revisa los campos marcados.
        </p>
      ) : null}

      <button type="submit" disabled={enviando} className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-brand-terracota px-6 font-semibold text-white hover:bg-brand-ink disabled:opacity-70 sm:self-start">
        {enviando ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : null}
        {enviando ? 'Enviando…' : 'Confirmar inscripción'}
      </button>
    </form>
  )
}

type PropsInput = { id: string; name: string; 'aria-invalid'?: 'true'; 'aria-describedby'?: string }

function Campo({ id, label, ayuda, error, className = '', children }: { id: string; label: string; ayuda?: string; error?: string; className?: string; children: (p: PropsInput) => React.ReactNode }) {
  const describe = [ayuda ? `${id}-ayuda` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ')
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-sm font-semibold text-brand-ink">
        {label}
      </label>
      {ayuda ? (
        <p id={`${id}-ayuda`} className="text-xs text-brand-muted">
          {ayuda}
        </p>
      ) : null}
      {children({ id, name: id, 'aria-invalid': error ? 'true' : undefined, 'aria-describedby': describe || undefined })}
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-xs text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  )
}

function Opcion({ checked, onChange, titulo, destacado, children }: { checked: boolean; onChange: () => void; titulo: string; destacado?: string; children: React.ReactNode }) {
  return (
    <label className="flex cursor-pointer items-start gap-2 rounded-2xl border border-brand-beige p-3 text-sm has-checked:border-2 has-checked:border-brand-terracota has-checked:bg-brand-terracota/5">
      <input type="radio" name="modo_pago" checked={checked} onChange={onChange} className="mt-1 accent-brand-terracota" />
      <span>
        <span className="flex flex-wrap items-center gap-2 font-semibold text-brand-ink">
          {titulo}
          {destacado ? <span className="rounded-full bg-brand-teal/10 px-2 py-0.5 text-xs text-brand-teal">{destacado}</span> : null}
        </span>
        <span className="text-xs text-brand-muted">{children}</span>
      </span>
    </label>
  )
}
