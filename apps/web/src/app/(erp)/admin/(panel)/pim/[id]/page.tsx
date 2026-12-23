import { ArrowLeft, Boxes } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireAuth } from '@/lib/auth/dal'
import { parseRouteId } from '@/lib/legacy/binary-response'
import { listProductosPim } from '@/lib/pim/api'
import { CHEQUEOS, completitud, faltantes, sugerenciasClasificacion, valoresFicha } from '@/lib/pim/domain'
import { Badge } from '../../../_components/ui'
import { FichaForm } from '../_components/ficha-form'
import { FotosForm } from '../_components/fotos-form'

export const metadata: Metadata = { title: 'Ficha de producto' }

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ creado?: string }> }) {
  const auth = await requireAuth()
  const id = parseRouteId((await params).id)
  if (!id) notFound()
  const productos = await listProductosPim(auth)
  const p = productos.find((x) => x.id === id)
  if (!p) notFound()
  const creado = (await searchParams).creado === '1'

  const valores = valoresFicha(p)
  const pendientes = new Set(faltantes(p))
  const pct = completitud(p)

  return (
    <div className="flex flex-col gap-4">
      <Link href="/admin/pim" className="inline-flex w-fit items-center gap-1 text-label-lg text-primary hover:underline">
        <ArrowLeft aria-hidden="true" className="size-4" /> Catálogo PIM
      </Link>

      <header className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-headline-lg text-on-surface">{p.nombre}</h1>
          <p className="font-mono text-body-sm text-on-surface-variant">
            SKU {p.sku ?? '—'} · EAN {p.ean ?? '—'} · /{p.slug}
          </p>
        </div>
        <Badge tone={p.activo ? 'success' : 'neutral'}>{p.activo ? 'Publicado' : 'Oculto'}</Badge>
        <Link href={`/admin/inventario/${p.id}`} className="inline-flex h-9 items-center gap-1.5 rounded border border-outline-variant px-3 text-label-lg text-primary hover:bg-surface-low">
          <Boxes aria-hidden="true" className="size-4" /> Stock: {p.stock_actual}
        </Link>
      </header>

      {creado ? (
        <p role="status" className="rounded-md bg-success-container p-3 text-body-md text-on-success-container">
          Producto creado con SKU {p.sku}. Ahora agrega sus fotos y registra el stock inicial en Inventario.
        </p>
      ) : null}

      <div className="grid items-start gap-4 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <FichaForm id={p.id} valores={valores} sugerencias={sugerenciasClasificacion(productos)} />
        </div>
        <aside className="flex flex-col gap-4 xl:sticky xl:top-4">
          <FotosForm id={p.id} imagenes={p.imagenes ?? []} />
          <section className="rounded-md border border-outline-variant bg-surface-lowest p-4" aria-label="Calidad de la ficha">
            <h2 className="mb-2 font-display text-title-sm text-on-surface">Ficha completa al {pct}%</h2>
            <ul className="flex flex-col gap-1.5 text-body-sm">
              {CHEQUEOS.map((c) => (
                <li key={c.id} className={pendientes.has(c.id) ? 'text-on-surface-variant' : 'text-on-surface'}>
                  <span aria-hidden="true" className={pendientes.has(c.id) ? 'text-error' : 'text-success'}>
                    {pendientes.has(c.id) ? '○' : '●'}
                  </span>{' '}
                  {c.label}
                  <span className="sr-only">{pendientes.has(c.id) ? ': pendiente' : ': completo'}</span>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  )
}
