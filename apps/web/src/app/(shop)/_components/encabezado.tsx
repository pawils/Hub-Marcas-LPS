import { MapPin, Search, Truck } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { CATEGORIAS } from '@/lib/tienda/domain'
import { MARCA } from '@/lib/tienda/marca'
import { CarritoPanel } from './carrito-panel'

export function Encabezado() {
  return (
    <header className="sticky top-0 z-30 print:hidden border-b border-brand-sand bg-brand-cream/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:gap-5 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2" aria-label={`${MARCA.nombre}, inicio`}>
          <Image src={MARCA.logo} alt="" width={40} height={40} className="size-10 rounded-full" priority />
          <span className="hidden font-serif text-2xl text-brand-ink sm:inline">Artesanitas</span>
        </Link>
        <form action="/" role="search" className="relative flex-1">
          <label htmlFor="buscar" className="sr-only">
            Buscar en la tienda
          </label>
          <input
            id="buscar"
            name="q"
            type="search"
            maxLength={80}
            placeholder="Buscar tazas, sets, Navidad…"
            className="h-11 w-full rounded-full border border-brand-beige bg-white pr-12 pl-4 text-sm placeholder:text-brand-muted focus:border-brand-terracota focus:outline-none"
          />
          <button type="submit" aria-label="Buscar" className="absolute top-1 right-1 grid size-9 place-items-center rounded-full bg-brand-ink text-brand-cream hover:bg-brand-terracota">
            <Search aria-hidden="true" className="size-4" />
          </button>
        </form>
        <a href="/seguimiento" className="hidden items-center gap-1.5 text-sm text-brand-ink hover:text-brand-terracota md:inline-flex">
          <Truck aria-hidden="true" className="size-4" /> Rastrear pedido
        </a>
        <CarritoPanel />
      </div>
      <nav aria-label="Categorías" className="bg-brand-ink text-brand-cream">
        <ul className="mx-auto flex max-w-7xl items-center gap-5 overflow-x-auto px-4 py-2 text-sm whitespace-nowrap sm:px-6">
          <li className="hidden items-center gap-1.5 text-brand-beige lg:flex">
            <MapPin aria-hidden="true" className="size-4" /> Envíos a todo el Perú
          </li>
          <li>
            <Link href="/#catalogo" className="font-semibold hover:text-brand-beige">
              Todo el catálogo
            </Link>
          </li>
          {(Object.entries(CATEGORIAS) as [string, string][]).map(([k, label]) => (
            <li key={k}>
              <Link href={`/?categoria=${k}#catalogo`} className="hover:text-brand-beige">
                {label}
              </Link>
            </li>
          ))}
          <li>
            <a href="/inscripcion" className="hover:text-brand-beige">
              Talleres
            </a>
          </li>
          <li className="ml-auto hidden text-brand-beige lg:block">Recojo gratis en Trujillo</li>
        </ul>
      </nav>
    </header>
  )
}
