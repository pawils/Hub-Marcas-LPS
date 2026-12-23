'use client'

import Image from 'next/image'
import { useState } from 'react'
import { soles } from '@/lib/tienda/marca'

export const PAGO = { numero: '923282069', titular: 'Diana Cecilia Culqui' }
const QR = { yape: '/imagenes/Artesanitas/QR_pago_yape_artesanitas_1.jpeg', plin: '/imagenes/Artesanitas/QR_pago_plin_artesanitas_1.jpg' } as const

/** QR de Yape/Plin, número para copiar y campo de la captura (`name="comprobante"`). */
export function PagoQr({ montoCents, error, texto }: { montoCents: number; error?: string; texto?: React.ReactNode }) {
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
          {texto ?? 'Paga'} <strong className="text-lg tabular-nums">{soles(montoCents)}</strong> por Yape o Plin a <strong>{PAGO.titular}</strong>.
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
