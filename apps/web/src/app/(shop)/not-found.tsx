import Link from 'next/link'

export default function NoEncontrado() {
  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <p className="text-sm font-semibold uppercase tracking-wider text-brand-terracota">Error 404</p>
      <h1 className="mt-2 font-serif text-3xl text-brand-ink">No encontramos esta pieza</h1>
      <p className="mt-3 text-brand-muted">Puede que ya no esté en el catálogo o que el enlace tenga un error.</p>
      <Link href="/#catalogo" className="mt-6 inline-flex h-12 items-center rounded-full bg-brand-ink px-6 text-sm font-semibold text-brand-cream hover:bg-brand-terracota">
        Ver el catálogo
      </Link>
    </div>
  )
}
