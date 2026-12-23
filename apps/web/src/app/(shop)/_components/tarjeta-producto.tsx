import Link from 'next/link'
import { maxCantidad, type ProductoTienda } from '@/lib/tienda/domain'
import { formatYmd } from '@/lib/pedidos/domain'
import { BotonAgregar } from './boton-agregar'
import { Foto } from './foto'
import { Precio } from './precio'

export function Disponibilidad({ p }: { p: ProductoTienda }) {
  if (p.agotado) return <span className="text-xs font-medium text-brand-muted">Agotado por ahora</span>
  if (p.preventa)
    return <span className="text-xs font-medium text-brand-terracota">Preventa · entrega {p.fechaEntrega ? formatYmd(p.fechaEntrega) : 'por confirmar'}</span>
  if (p.aPedido) return <span className="text-xs font-medium text-brand-terracota">A pedido · te confirmamos la fecha</span>
  return <span className="text-xs font-medium text-brand-teal">{p.stock <= 3 ? `¡Últimas ${p.stock}!` : 'En stock'} · envío inmediato</span>
}

export function TarjetaProducto({ p, prioridad = false }: { p: ProductoTienda; prioridad?: boolean }) {
  return (
    <article className="group flex w-full flex-col rounded-3xl border border-brand-sand bg-white p-3 transition-shadow hover:shadow-md">
      <Link href={`/producto/${p.slug}`} className="relative block aspect-[4/5] overflow-hidden rounded-2xl bg-brand-cream">
        <Foto src={p.imagenes[0]} alt={p.nombre} sizes="(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 50vw" priority={prioridad} className="transition-transform duration-500 group-hover:scale-105" />
        {p.agotado ? <span className="absolute top-3 left-3 rounded-full bg-brand-ink/90 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-brand-cream">Agotado</span> : null}
        {p.precioRegularCents ? <span className="absolute top-3 right-3 rounded-full bg-brand-terracota px-3 py-1 text-[11px] font-semibold text-white">{p.etiquetaPromo || 'Oferta'}</span> : null}
      </Link>
      <div className="flex flex-1 flex-col gap-1.5 px-1 pt-3">
        {p.coleccion && p.coleccion !== 'Catálogo General' ? <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-muted">{p.coleccion.replace(/^Colección /, '')}</p> : null}
        <h3 className="font-serif text-base leading-snug text-brand-ink">
          <Link href={`/producto/${p.slug}`} className="hover:text-brand-terracota">
            {p.nombre}
          </Link>
        </h3>
        <Precio cents={p.precioCents} regularCents={p.precioRegularCents} />
        <Disponibilidad p={p} />
        <div className="mt-auto pt-2">
          <BotonAgregar agotado={p.agotado} producto={{ slug: p.slug, sku: p.sku, nombre: p.nombre, precioCents: p.precioCents, preventa: p.preventa, imagen: p.imagenes[0], max: maxCantidad(p) }} />
        </div>
      </div>
    </article>
  )
}
