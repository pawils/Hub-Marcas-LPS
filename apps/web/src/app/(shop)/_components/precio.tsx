import { soles } from '@/lib/tienda/marca'

export function Precio({ cents, regularCents, grande = false }: { cents: number; regularCents: number | null; grande?: boolean }) {
  return (
    <p className="flex flex-wrap items-baseline gap-x-2">
      <span className={`font-semibold tabular-nums text-brand-ink ${grande ? 'text-3xl' : 'text-lg'}`}>{soles(cents)}</span>
      {regularCents ? (
        <>
          <s className="text-sm tabular-nums text-brand-muted">
            <span className="sr-only">Antes </span>
            {soles(regularCents)}
          </s>
          <span className="rounded-full bg-brand-terracota/10 px-2 py-0.5 text-xs font-semibold text-brand-terracota">−{Math.round((1 - cents / regularCents) * 100)}%</span>
        </>
      ) : null}
    </p>
  )
}
