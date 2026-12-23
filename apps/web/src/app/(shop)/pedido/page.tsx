import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { Suspense } from 'react'
import { obtenerCatalogo } from '@/lib/tienda/api'
import { paraCarrito, resolverProductoPedido } from '@/lib/tienda/experiencias'
import { AgregarYPagar } from './agregar-y-pagar'

export const metadata: Metadata = { title: 'Tu pedido', robots: { index: false } }

type SP = Promise<Record<string, string | string[] | undefined>>
const uno = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)

/** Parámetros de campaña que se conservan al redirigir (atribución de Meta/Google). */
function campania(sp: Record<string, string | string[] | undefined>): string {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(sp)) {
    const val = uno(v)
    if (val && /^(utm_[a-z]+|fbclid|gclid)$/.test(k)) q.set(k, val.slice(0, 200))
  }
  const s = q.toString()
  return s ? `?${s}` : ''
}

/**
 * Antigua página de reservas. Los anuncios y mensajes enlazan `/pedido?producto=<slug|alias>`:
 * se agrega esa pieza al carrito y se pasa al checkout (pago al 100 % por defecto,
 * reserva opcional si es preventa). Sin producto, se muestra el catálogo de preventa.
 */
export default function PedidoPage({ searchParams }: { searchParams: SP }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center sm:px-6">
      <Suspense fallback={<p className="text-brand-muted">Preparando tu pedido…</p>}>
        <Resolver searchParams={searchParams} />
      </Suspense>
    </div>
  )
}

async function Resolver({ searchParams }: { searchParams: SP }) {
  const [catalogo, sp] = await Promise.all([obtenerCatalogo(), searchParams])
  const qs = campania(sp)
  if (uno(sp.coleccion)?.toLowerCase() === 'rapunzel') redirect(`/rapunzel${qs}#modelos`)
  const p = catalogo.ok ? resolverProductoPedido(uno(sp.producto), catalogo.productos) : null
  if (!p) {
    const preventa = catalogo.ok && catalogo.productos.some((x) => x.preventa)
    const q = new URLSearchParams(qs)
    if (preventa) q.set('entrega', 'preventa')
    redirect(`/${q.size ? `?${q}` : ''}#catalogo`)
  }
  return <AgregarYPagar producto={paraCarrito(p)} destino={`/checkout${qs}`} />
}
