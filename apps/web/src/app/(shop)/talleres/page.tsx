import { CalendarDays, Check, Clock, MapPin, MessageCircle, Users } from 'lucide-react'
import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { Suspense } from 'react'
import { formatYmd } from '@/lib/pedidos/domain'
import { obtenerTalleres } from '@/lib/tienda/api'
import { MINIMO_PARTICIPANTES, PAQUETES_CUMPLEANOS } from '@/lib/tienda/experiencias'
import { enlaceWhatsapp, soles } from '@/lib/tienda/marca'

export const metadata: Metadata = {
  title: 'Talleres de cerámica y cumpleaños',
  description: 'Talleres de arcilla y pintado de cerámica en Trujillo, paquetes de cumpleaños y taller para parejas. Inscríbete en línea.',
  alternates: { canonical: '/talleres' },
  openGraph: { images: ['/imagenes/Artesanitas/banner_talleres_1.jpeg'] },
}

export default function TalleresPage() {
  return (
    <>
      <section className="relative isolate overflow-hidden">
        <Image src="/imagenes/Artesanitas/banner_talleres_1.jpeg" alt="" fill priority sizes="100vw" className="-z-10 object-cover" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-brand-ink/85 via-brand-ink/55 to-transparent" />
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 md:py-24">
          <p className="text-sm font-semibold uppercase tracking-wider text-brand-beige">Talleres presenciales en Trujillo</p>
          <h1 className="mt-2 max-w-xl font-serif text-4xl leading-tight text-white md:text-5xl">Crea con tus manos</h1>
          <p className="mt-4 max-w-md text-lg text-white/90">Modela arcilla y pinta tu propia pieza con la guía del taller. Todo el material incluido.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#proximos" className="inline-flex h-12 items-center rounded-full bg-brand-terracota px-6 text-sm font-semibold text-white hover:bg-white hover:text-brand-ink">
              Ver próximos talleres
            </a>
            <a href="#cumpleanos" className="inline-flex h-12 items-center rounded-full border border-white/70 px-6 text-sm font-semibold text-white hover:bg-white/10">
              Cumpleaños
            </a>
          </div>
        </div>
      </section>

      <section id="proximos" aria-labelledby="proximos-titulo" className="mx-auto max-w-7xl scroll-mt-28 px-4 py-12 sm:px-6">
        <h2 id="proximos-titulo" className="font-serif text-3xl text-brand-ink">
          Próximos talleres
        </h2>
        <Suspense fallback={<div className="mt-6 h-48 animate-pulse rounded-3xl bg-brand-sand" aria-busy="true" />}>
          <Proximos />
        </Suspense>
      </section>

      <section id="cumpleanos" aria-labelledby="cumple-titulo" className="scroll-mt-28 bg-white/60 py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid items-center gap-8 md:grid-cols-[1fr_1.2fr]">
            <div>
              <p className="text-sm font-semibold uppercase tracking-wider text-brand-terracota">Cumpleaños creativos</p>
              <h2 id="cumple-titulo" className="mt-1 font-serif text-3xl text-brand-ink">
                Celebra creando con tus invitados
              </h2>
              <p className="mt-3 text-brand-muted">Una experiencia distinta: cada invitado se lleva un recuerdo hecho por sus propias manos.</p>
              <ul className="mt-4 flex flex-col gap-1.5 text-sm text-brand-ink">
                <li className="flex gap-2">
                  <Users aria-hidden="true" className="size-4 shrink-0 text-brand-terracota" /> Desde {MINIMO_PARTICIPANTES} participantes.
                </li>
                <li className="flex gap-2">
                  <Check aria-hidden="true" className="size-4 shrink-0 text-brand-terracota" /> Todos los materiales incluidos.
                </li>
                <li className="flex gap-2">
                  <MapPin aria-hidden="true" className="size-4 shrink-0 text-brand-terracota" /> En el taller o en tu local (se suma la movilidad).
                </li>
              </ul>
            </div>
            <div className="relative aspect-[16/10] overflow-hidden rounded-3xl bg-brand-sand">
              <Image src="/imagenes/Artesanitas/banner_cumpleaños_1.jpeg" alt="Niños pintando cerámica en un cumpleaños" fill sizes="(min-width: 768px) 55vw, 100vw" className="object-cover" />
            </div>
          </div>
          <ul className="mt-8 grid gap-4 md:grid-cols-3">
            {PAQUETES_CUMPLEANOS.map((p, i) => (
              <li key={p.id} className={`relative flex flex-col rounded-3xl border bg-white p-5 ${'destacado' in p ? 'border-2 border-brand-terracota' : 'border-brand-sand'}`}>
                {'destacado' in p ? <span className="absolute -top-3 left-5 rounded-full bg-brand-terracota px-3 py-0.5 text-xs font-semibold text-white">{p.destacado}</span> : null}
                <p className="text-xs font-semibold uppercase tracking-wider text-brand-muted">Paquete {i + 1}</p>
                <h3 className="mt-1 font-serif text-xl text-brand-ink">{p.nombre}</h3>
                <p className="mt-2">
                  <span className="text-2xl font-semibold text-brand-ink">{soles(p.precioCents)}</span> <span className="text-sm text-brand-muted">por persona</span>
                </p>
                <ul className="mt-4 flex flex-1 flex-col gap-1.5 text-sm text-brand-ink">
                  {p.incluye.map((x) => (
                    <li key={x} className="flex gap-2">
                      <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand-teal" />
                      {x}
                    </li>
                  ))}
                </ul>
                <a
                  href={enlaceWhatsapp(`Hola Artesanitas, me interesa el Paquete ${i + 1} (${p.nombre}) para un cumpleaños.`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-5 inline-flex h-11 items-center justify-center gap-2 rounded-full bg-brand-ink text-sm font-semibold text-brand-cream hover:bg-brand-terracota"
                >
                  <MessageCircle aria-hidden="true" className="size-4" /> Cotizar por WhatsApp
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="parejas" aria-labelledby="parejas-titulo" className="mx-auto grid max-w-7xl scroll-mt-28 items-center gap-8 px-4 py-12 sm:px-6 md:grid-cols-2">
        <div className="relative aspect-[4/3] overflow-hidden rounded-3xl bg-brand-sand">
          <Image src="/imagenes/Artesanitas/banner_taller_parejas_1.jpeg" alt="Pareja modelando arcilla en el taller" fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />
        </div>
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-brand-terracota">Para ustedes dos</p>
          <h2 id="parejas-titulo" className="mt-1 font-serif text-3xl text-brand-ink">
            Taller de parejas
          </h2>
          <p className="mt-3 text-brand-muted">Conecten, creen y lleven a casa algo hecho por ustedes. Un espacio para desconectar, divertirse y crear juntos.</p>
          <a
            href={enlaceWhatsapp('Hola Artesanitas, me interesa el Taller de Parejas.')}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-brand-ink px-6 text-sm font-semibold text-brand-cream hover:bg-brand-terracota"
          >
            <MessageCircle aria-hidden="true" className="size-4" /> Reservar por WhatsApp
          </a>
        </div>
      </section>
    </>
  )
}

async function Proximos() {
  const r = await obtenerTalleres()
  if (!r.ok)
    return (
      <p role="alert" className="mt-6 rounded-2xl bg-white p-6 text-brand-muted">
        No pudimos cargar los talleres en este momento. Escríbenos por WhatsApp y te contamos las próximas fechas.
      </p>
    )
  if (!r.talleres.length)
    return (
      <div className="mt-6 rounded-3xl bg-white p-6">
        <p className="font-semibold text-brand-ink">Estamos preparando las próximas fechas.</p>
        <p className="mt-1 text-sm text-brand-muted">Escríbenos y te avisamos apenas abramos inscripciones.</p>
        <a
          href={enlaceWhatsapp('Hola Artesanitas, quiero que me avisen de los próximos talleres.')}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-flex h-11 items-center gap-2 rounded-full bg-brand-ink px-5 text-sm font-semibold text-brand-cream hover:bg-brand-terracota"
        >
          <MessageCircle aria-hidden="true" className="size-4" /> Avisarme por WhatsApp
        </a>
      </div>
    )
  return (
    <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {r.talleres.map((t) => (
        <li key={t.id} className="flex flex-col rounded-3xl border border-brand-sand bg-white p-5">
          {t.paraNinos ? <span className="self-start rounded-full bg-brand-teal/10 px-2.5 py-0.5 text-xs font-semibold text-brand-teal">Para niños con acompañante</span> : null}
          <h3 className="mt-2 font-serif text-xl text-brand-ink">{t.nombre}</h3>
          <ul className="mt-3 flex flex-1 flex-col gap-1.5 text-sm text-brand-muted">
            <li className="flex gap-2">
              <CalendarDays aria-hidden="true" className="size-4 shrink-0 text-brand-terracota" /> {formatYmd(t.fecha)}
            </li>
            {t.hora ? (
              <li className="flex gap-2">
                <Clock aria-hidden="true" className="size-4 shrink-0 text-brand-terracota" /> {t.hora}
              </li>
            ) : null}
            {t.ubicacion ? (
              <li className="flex gap-2">
                <MapPin aria-hidden="true" className="size-4 shrink-0 text-brand-terracota" /> {t.ubicacion}
              </li>
            ) : null}
          </ul>
          <div className="mt-4 flex items-center justify-between gap-3">
            {t.precioCents ? <span className="text-lg font-semibold text-brand-ink">{soles(t.precioCents)}</span> : <span />}
            <Link href={`/inscripcion?taller=${t.id}`} className="inline-flex h-11 items-center rounded-full bg-brand-terracota px-5 text-sm font-semibold text-white hover:bg-brand-ink">
              Inscribirme
            </Link>
          </div>
        </li>
      ))}
    </ul>
  )
}
