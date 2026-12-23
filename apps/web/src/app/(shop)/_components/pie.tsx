import { cacheLife } from 'next/cache'
import Link from 'next/link'
import { MARCA, enlaceWhatsapp } from '@/lib/tienda/marca'

/** Año en caché (un día): evita leer el reloj en cada render del pie. */
async function Anio() {
  'use cache'
  cacheLife('days')
  return <>{new Date().getFullYear()}</>
}

export function Pie() {
  return (
    <footer className="mt-16 print:hidden border-t border-brand-sand bg-brand-sand/60">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 text-sm sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        <div>
          <p className="font-serif text-xl text-brand-ink">Artesanitas</p>
          <p className="mt-1 text-brand-muted">
            {MARCA.lema}. Cerámica pintada a mano en {MARCA.ciudad}.
          </p>
        </div>
        <nav aria-label="Tienda">
          <p className="font-semibold text-brand-ink">Tienda</p>
          <ul className="mt-2 space-y-1.5 text-brand-muted">
            <li><Link href="/#catalogo" className="hover:text-brand-terracota">Catálogo</Link></li>
            <li><a href="/seguimiento" className="hover:text-brand-terracota">Rastrear mi pedido</a></li>
            <li><a href="/talleres" className="hover:text-brand-terracota">Talleres y cumpleaños</a></li>
          </ul>
        </nav>
        <nav aria-label="Ayuda">
          <p className="font-semibold text-brand-ink">Ayuda</p>
          <ul className="mt-2 space-y-1.5 text-brand-muted">
            <li><a href={enlaceWhatsapp('Hola Artesanitas, tengo una consulta')} target="_blank" rel="noopener noreferrer" className="hover:text-brand-terracota">WhatsApp</a></li>
            <li><a href={`mailto:${MARCA.email}`} className="hover:text-brand-terracota">{MARCA.email}</a></li>
            <li><a href={MARCA.instagram} target="_blank" rel="noopener noreferrer" className="hover:text-brand-terracota">Instagram</a></li>
          </ul>
        </nav>
        <div>
          <a href="/libro-de-reclamaciones" className="inline-flex flex-col rounded-xl border border-brand-beige bg-white px-4 py-3 hover:border-brand-terracota">
            <span className="font-semibold text-brand-ink">Libro de Reclamaciones</span>
            <span className="text-xs text-brand-muted">Conforme al Código de Protección al Consumidor</span>
          </a>
        </div>
      </div>
      <p className="border-t border-brand-sand py-4 text-center text-xs text-brand-muted">
        © <Anio /> {MARCA.nombre} · Los Pilares
      </p>
    </footer>
  )
}
