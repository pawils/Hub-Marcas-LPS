import { MessageCircle } from 'lucide-react'
import Link from 'next/link'
import { formatFechaHora, formatSoles, formatYmd } from '@/lib/pedidos/domain'
import { enlaceWhatsapp, ORIGEN_LABEL, PAGO_INFO, type InscripcionView } from '@/lib/talleres/domain'
import { Badge } from '../../../_components/ui'
import { EliminarInscripcion, PagoInscripcion } from './inscripcion-acciones'

/** Tabla de inscritos con registro de pago; compartida por Talleres e Inscripciones. */
export function InscripcionesTabla({ items, conTaller = true }: { items: readonly InscripcionView[]; conTaller?: boolean }) {
  return (
    <div className="overflow-x-auto rounded-md border border-outline-variant bg-surface-lowest">
      <table className={`w-full text-left text-body-sm ${conTaller ? 'min-w-[900px]' : 'min-w-[720px]'}`}>
        <thead className="bg-surface-low text-label-md uppercase text-on-surface-variant">
          <tr>
            <th scope="col" className="px-3 py-2">Participante</th>
            {conTaller ? <th scope="col" className="px-3 py-2">Taller</th> : null}
            <th scope="col" className="px-3 py-2">Inscripción</th>
            <th scope="col" className="px-3 py-2">Pago</th>
            <th scope="col" className="px-3 py-2">Pagado (S/)</th>
            <th scope="col" className="px-3 py-2 text-right">Saldo</th>
            <th scope="col" className="px-3 py-2"><span className="sr-only">Acciones</span></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-outline-variant">
          {items.map((i) => {
            const wa = enlaceWhatsapp(i.whatsapp)
            return (
              <tr key={i.id} className="align-top hover:bg-surface-low">
                <td className="px-3 py-2">
                  <span className="block text-on-surface">
                    {i.nombre}
                    {i.edad ? <span className="text-on-surface-variant"> · {i.edad} años</span> : null}
                  </span>
                  {wa ? (
                    <a href={wa} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
                      <MessageCircle aria-hidden="true" className="size-3.5" /> {i.whatsapp}
                    </a>
                  ) : (
                    <span className="block text-on-surface-variant">{i.whatsapp || '—'}</span>
                  )}
                  {i.acompanantes.length ? <span className="block text-on-surface-variant">Con: {i.acompanantes.join(', ')}</span> : null}
                </td>
                {conTaller ? (
                  <td className="px-3 py-2">
                    {i.tallerId ? (
                      <Link href={`/admin/talleres/${i.tallerId}`} className="text-primary hover:underline">
                        {i.taller.nombre}
                      </Link>
                    ) : (
                      i.taller.nombre
                    )}
                    <span className="block text-on-surface-variant">{formatYmd(i.taller.fechaYmd)}</span>
                  </td>
                ) : null}
                <td className="whitespace-nowrap px-3 py-2">
                  <span className="block text-on-surface">{formatFechaHora(i.inscritoEn)}</span>
                  <span className="block text-on-surface-variant">{ORIGEN_LABEL[i.origen] ?? i.origen}</span>
                </td>
                <td className="px-3 py-2">
                  <Badge tone={PAGO_INFO[i.estado].tone}>{PAGO_INFO[i.estado].label}</Badge>
                </td>
                <td className="px-3 py-2">
                  <PagoInscripcion key={i.pagadoCents} id={i.id} pagado={i.pagadoCents / 100} precio={i.precioCents / 100} />
                </td>
                <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{i.saldoCents ? formatSoles(i.saldoCents) : '—'}</td>
                <td className="px-3 py-2 text-right">
                  <EliminarInscripcion id={i.id} nombre={i.nombre} />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
