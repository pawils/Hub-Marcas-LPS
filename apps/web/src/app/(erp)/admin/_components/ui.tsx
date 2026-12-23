import Link from 'next/link'
import type { Tone } from '@/lib/pedidos/labels'

/** Piezas visuales base del ERP. Server Components puros, sin estado. */

const TONE_CLASSES: Record<Tone, string> = {
  neutral: 'bg-surface-container text-on-surface-variant',
  info: 'bg-info-container text-on-info-container',
  warning: 'bg-warning-container text-on-warning-container',
  success: 'bg-success-container text-on-success-container',
  error: 'bg-error-container text-on-error-container',
  primary: 'bg-primary-container text-on-primary-container',
}

export function Badge({ tone, children, title }: { tone: Tone; children: React.ReactNode; title?: string }) {
  return (
    <span title={title} className={`inline-flex items-center gap-1 whitespace-nowrap rounded px-2 py-0.5 text-label-sm ${TONE_CLASSES[tone]}`}>
      {children}
    </span>
  )
}

export function StatCard({ label, value, hint, tone = 'neutral' }: { label: string; value: string; hint?: string; tone?: Tone }) {
  const accent = tone === 'neutral' ? 'border-l-outline-variant' : tone === 'warning' ? 'border-l-warning' : tone === 'error' ? 'border-l-error' : tone === 'success' ? 'border-l-success' : 'border-l-primary'
  return (
    <div className={`rounded-md border border-l-4 border-outline-variant ${accent} bg-surface-lowest p-4`}>
      <p className="text-label-md uppercase text-on-surface-variant">{label}</p>
      <p className="mt-1 font-display text-headline-md tabular-nums text-on-surface">{value}</p>
      {hint ? <p className="mt-1 text-body-sm text-on-surface-variant">{hint}</p> : null}
    </div>
  )
}

export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-md border border-dashed border-outline-variant bg-surface-lowest p-8 text-center">
      <p className="font-display text-title-md text-on-surface">{title}</p>
      {children ? <div className="mt-1 text-body-md text-on-surface-variant">{children}</div> : null}
    </div>
  )
}

/** Paginación con enlaces reales (funciona sin JS y se puede compartir). */
export function Pagination({
  page,
  pageCount,
  from,
  to,
  total,
  hrefFor,
}: {
  page: number
  pageCount: number
  from: number
  to: number
  total: number
  hrefFor: (page: number) => string
}) {
  const btn = 'inline-flex h-9 items-center rounded border border-outline-variant px-3 text-label-lg'
  return (
    <nav aria-label="Paginación" className="flex flex-wrap items-center justify-between gap-3 text-body-sm text-on-surface-variant">
      <p>
        {total === 0 ? 'Sin resultados' : `${from}–${to} de ${total}`}
      </p>
      <div className="flex items-center gap-2">
        {page > 1 ? (
          <Link href={hrefFor(page - 1)} className={`${btn} bg-surface-lowest text-on-surface hover:bg-surface-container`} rel="prev">
            Anterior
          </Link>
        ) : (
          <span className={`${btn} text-outline`} aria-disabled="true">Anterior</span>
        )}
        <span className="tabular-nums">
          {page} / {pageCount}
        </span>
        {page < pageCount ? (
          <Link href={hrefFor(page + 1)} className={`${btn} bg-surface-lowest text-on-surface hover:bg-surface-container`} rel="next">
            Siguiente
          </Link>
        ) : (
          <span className={`${btn} text-outline`} aria-disabled="true">Siguiente</span>
        )}
      </div>
    </nav>
  )
}
