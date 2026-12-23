import { ArrowLeft, ImageIcon } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireAuth } from '@/lib/auth/dal'
import { parseRouteId } from '@/lib/legacy/binary-response'
import { formatFechaHora, formatSoles, formatYmd } from '@/lib/pedidos/domain'
import { listReclamos } from '@/lib/reclamaciones/api'
import { ESTADO_RECLAMO_INFO, PLAZO_INFO, plazoTexto } from '@/lib/reclamaciones/domain'
import { Badge } from '../../../_components/ui'
import { EstadoReclamoForm, RespuestaForm } from './_components/acciones'

export const metadata: Metadata = { title: 'Hoja de reclamación' }

function Dato({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-label-md text-on-surface-variant">{label}</dt>
      <dd className="text-body-md text-on-surface">{children || '—'}</dd>
    </div>
  )
}

function Bloque({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="rounded-md border border-outline-variant bg-surface-lowest p-4" aria-label={titulo}>
      <h2 className="mb-3 font-display text-title-sm text-on-surface">{titulo}</h2>
      {children}
    </section>
  )
}

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ respuesta?: string }> }) {
  const auth = await requireAuth()
  const id = parseRouteId((await params).id)
  if (!id) notFound()
  const { reclamos } = await listReclamos(auth)
  const r = reclamos.find((x) => x.hoja.id === id)
  if (!r) notFound()
  const h = r.hoja
  const resultado = (await searchParams).respuesta

  return (
    <div className="flex flex-col gap-4">
      <Link href="/admin/reclamaciones" className="inline-flex w-fit items-center gap-1 text-label-lg text-primary hover:underline">
        <ArrowLeft aria-hidden="true" className="size-4" /> Libro de Reclamaciones
      </Link>

      <header className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-headline-lg text-on-surface">
            Hoja N.° <span className="font-mono">{h.numero_hoja}</span>
          </h1>
          <p className="text-body-sm text-on-surface-variant">
            <span className="capitalize">{h.tipo_reclamacion}</span> presentado el {formatFechaHora(h.created_at)} · {plazoTexto(r)}
          </p>
        </div>
        {r.plazo === 'respondido' ? (
          <Badge tone={r.aTiempo ? 'success' : 'warning'}>{r.aTiempo ? 'Respondido a tiempo' : 'Respondido fuera de plazo'}</Badge>
        ) : (
          <>
            <Badge tone={PLAZO_INFO[r.plazo].tone}>{PLAZO_INFO[r.plazo].label}</Badge>
            <Badge tone={ESTADO_RECLAMO_INFO[h.estado].tone}>{ESTADO_RECLAMO_INFO[h.estado].label}</Badge>
          </>
        )}
      </header>

      {resultado === 'enviada' ? (
        <p role="status" className="rounded-md bg-success-container p-3 text-body-md text-on-success-container">
          Respuesta registrada y enviada al correo del consumidor.
        </p>
      ) : resultado === 'registrada' ? (
        <p role="status" className="rounded-md bg-warning-container p-3 text-body-md text-on-warning-container">
          Respuesta registrada, pero el correo <strong>no se envió</strong>. Comunícala al consumidor por otro medio (correo o WhatsApp) y guarda la constancia.
        </p>
      ) : null}

      {r.plazo === 'vencido' ? (
        <p role="alert" className="rounded-md bg-error-container p-3 text-body-md text-on-error-container">
          El plazo legal venció el {formatYmd(r.limiteYmd)}. Responde cuanto antes: una respuesta tardía es mejor que ninguna ante una fiscalización.
        </p>
      ) : null}

      <div className="grid items-start gap-4 xl:grid-cols-3">
        <div className="flex flex-col gap-4 xl:col-span-2">
          <Bloque titulo="1. Identificación del consumidor">
            <dl className="grid gap-3 sm:grid-cols-2">
              <Dato label="Nombre">{h.consumidor_nombre}</Dato>
              <Dato label="Documento">{[h.consumidor_tipo_doc, h.consumidor_num_doc].filter(Boolean).join(' ')}</Dato>
              <Dato label="Teléfono">{h.consumidor_telefono}</Dato>
              <Dato label="Correo">{h.consumidor_email}</Dato>
              <Dato label="Domicilio">{h.consumidor_domicilio}</Dato>
              {h.es_menor_edad ? <Dato label="Apoderado (menor de edad)">{[h.apoderado_nombre, h.apoderado_documento].filter(Boolean).join(' · ')}</Dato> : null}
            </dl>
          </Bloque>

          <Bloque titulo="2. Bien contratado">
            <dl className="grid gap-3 sm:grid-cols-2">
              <Dato label="Tipo">
                <span className="capitalize">{h.tipo_bien}</span>
              </Dato>
              <Dato label="Monto reclamado">{h.monto_reclamado > 0 ? formatSoles(Math.round(h.monto_reclamado * 100)) : null}</Dato>
              <Dato label="Descripción">{h.descripcion_bien}</Dato>
              <Dato label="Pedido de referencia">
                {h.codigo_pedido_ref ? (
                  <Link href={`/admin/pedidos?vista=todos&q=${encodeURIComponent(h.codigo_pedido_ref)}`} className="font-mono text-primary hover:underline">
                    {h.codigo_pedido_ref}
                  </Link>
                ) : null}
              </Dato>
            </dl>
          </Bloque>

          <Bloque titulo={`3. Detalle del ${h.tipo_reclamacion}`}>
            <dl className="flex flex-col gap-3">
              <Dato label="Detalle">
                <span className="whitespace-pre-line">{h.detalle_reclamacion}</span>
              </Dato>
              <Dato label="Pedido del consumidor">
                <span className="whitespace-pre-line">{h.pedido_consumidor}</span>
              </Dato>
            </dl>
            {h.tiene_evidencia ? (
              <a href={`/admin/reclamaciones/${h.id}/evidencia`} target="_blank" rel="noopener" className="mt-3 inline-flex items-center gap-1.5 text-label-lg text-primary hover:underline">
                <ImageIcon aria-hidden="true" className="size-4" /> Ver evidencia adjunta
              </a>
            ) : null}
          </Bloque>

          <Bloque titulo="4. Respuesta del proveedor">
            {h.estado === 'respondido' ? (
              <div className="flex flex-col gap-2">
                <p className="whitespace-pre-line rounded bg-surface-low p-3 text-body-md text-on-surface">{h.respuesta_proveedor}</p>
                <p className="text-body-sm text-on-surface-variant">
                  Respondido el {formatFechaHora(h.fecha_respuesta)} {r.aTiempo ? '· dentro del plazo legal' : '· fuera del plazo legal'}
                </p>
              </div>
            ) : (
              <RespuestaForm id={h.id} email={h.consumidor_email} />
            )}
          </Bloque>
        </div>

        <aside className="flex flex-col gap-4">
          <Bloque titulo="Plazo legal">
            <dl className="flex flex-col gap-2">
              <Dato label="Presentado">{formatYmd(r.presentadoYmd)}</Dato>
              <Dato label="Fecha límite (15 días hábiles)">{formatYmd(r.limiteYmd)}</Dato>
              <Dato label="Situación">{plazoTexto(r)}</Dato>
            </dl>
          </Bloque>
          {h.estado !== 'respondido' ? (
            <Bloque titulo="Seguimiento interno">
              <p className="mb-3 text-body-sm text-on-surface-variant">Cambiar el estado no notifica al consumidor.</p>
              <EstadoReclamoForm id={h.id} estado={h.estado} />
            </Bloque>
          ) : null}
          <Bloque titulo="Proveedor registrado en la hoja">
            <dl className="flex flex-col gap-2">
              <Dato label="Razón social">{h.proveedor_razon_social}</Dato>
              <Dato label="RUC">{h.proveedor_ruc}</Dato>
              <Dato label="Domicilio">{h.proveedor_direccion}</Dato>
            </dl>
          </Bloque>
        </aside>
      </div>
    </div>
  )
}
