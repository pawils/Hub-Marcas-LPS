import { formatFechaHora, formatYmd } from '@/lib/pedidos/domain'
import { soles } from '@/lib/tienda/marca'
import type { HojaPublica } from '@/lib/tienda/reclamaciones'

const celda = 'border border-brand-ink/60 px-3 py-2 align-top text-left'
const titulo = 'border border-brand-ink/60 bg-brand-ink px-3 py-1.5 text-left text-xs font-semibold uppercase tracking-wide text-white print:bg-white print:text-black'

function Marca({ on, children }: { on: boolean; children: React.ReactNode }) {
  return (
    <span className="mr-4 inline-flex items-center gap-1.5">
      <span aria-hidden="true" className="grid size-4 place-items-center border border-brand-ink text-[11px] font-bold">
        {on ? 'X' : ''}
      </span>
      {children}
      <span className="sr-only">{on ? '(marcado)' : '(no marcado)'}</span>
    </span>
  )
}

/** Hoja de Reclamación con la estructura del Anexo I; se imprime tal cual. */
export function HojaOficial({ hoja }: { hoja: HojaPublica }) {
  const fechaLim = formatYmd(hoja.fecha_limite_respuesta?.slice(0, 10) ?? null)
  return (
    <div className="overflow-x-auto rounded-2xl border-2 border-brand-ink bg-white p-4 text-sm text-brand-ink print:rounded-none print:border-black print:p-0 print:text-[11px]">
      <table className="w-full border-collapse">
        <tbody>
          <tr>
            <td className={celda}>
              <strong>LIBRO DE RECLAMACIONES VIRTUAL</strong>
              <br />
              <span className="text-xs">Anexo I · Código de Protección y Defensa del Consumidor</span>
            </td>
            <td className={`${celda} text-center`}>
              <strong>HOJA DE RECLAMACIÓN</strong>
              <br />
              <span className="font-mono text-base font-bold text-brand-terracota print:text-black">N.º {hoja.numero_hoja}</span>
            </td>
          </tr>
          <tr>
            <td className={celda}>
              <strong>Fecha de registro:</strong> {formatFechaHora(hoja.created_at)}
            </td>
            <td className={celda}>
              <strong>Plazo máximo de respuesta:</strong> {fechaLim}
            </td>
          </tr>
        </tbody>
      </table>

      <Seccion n={1} titulo="Identificación del proveedor">
        <tr>
          <td className={celda}>
            <strong>Razón social:</strong> {hoja.proveedor_razon_social}
          </td>
          <td className={celda}>
            <strong>RUC:</strong> {hoja.proveedor_ruc || 'No especificado'} · <strong>Cód. est.:</strong> {hoja.proveedor_codigo_est || '0001-VIRTUAL'}
          </td>
        </tr>
        <tr>
          <td className={celda} colSpan={2}>
            <strong>Domicilio / establecimiento:</strong> {hoja.proveedor_direccion}
          </td>
        </tr>
      </Seccion>

      <Seccion n={2} titulo="Identificación del consumidor reclamante">
        <tr>
          <td className={celda}>
            <strong>Nombre:</strong> {hoja.consumidor_nombre}
          </td>
          <td className={celda}>
            <strong>{hoja.consumidor_tipo_doc}:</strong> {hoja.consumidor_num_doc}
          </td>
        </tr>
        <tr>
          <td className={celda} colSpan={2}>
            <strong>Domicilio:</strong> {hoja.consumidor_domicilio}
          </td>
        </tr>
        <tr>
          <td className={celda}>
            <strong>Teléfono:</strong> {hoja.consumidor_telefono}
          </td>
          <td className={celda}>
            <strong>Correo:</strong> {hoja.consumidor_email}
          </td>
        </tr>
        {hoja.es_menor_edad ? (
          <tr>
            <td className={celda} colSpan={2}>
              <strong>Padre, madre o representante (menor de edad):</strong> {hoja.apoderado_nombre}
              {hoja.apoderado_documento ? ` (${hoja.apoderado_documento})` : ''}
            </td>
          </tr>
        ) : null}
        {hoja.codigo_pedido_ref ? (
          <tr>
            <td className={celda} colSpan={2}>
              <strong>Pedido de referencia:</strong> {hoja.codigo_pedido_ref}
            </td>
          </tr>
        ) : null}
      </Seccion>

      <Seccion n={3} titulo="Identificación del bien contratado">
        <tr>
          <td className={celda}>
            <Marca on={hoja.tipo_bien === 'producto'}>Producto</Marca>
            <Marca on={hoja.tipo_bien === 'servicio'}>Servicio</Marca>
          </td>
          <td className={celda}>
            <strong>Monto reclamado:</strong> {soles(Math.round(hoja.monto_reclamado * 100))}
          </td>
        </tr>
        <tr>
          <td className={celda} colSpan={2}>
            <strong>Descripción:</strong> {hoja.descripcion_bien}
          </td>
        </tr>
      </Seccion>

      <Seccion n={4} titulo="Detalle de la reclamación y pedido del consumidor">
        <tr>
          <td className={celda} colSpan={2}>
            <Marca on={hoja.tipo_reclamacion === 'reclamo'}>Reclamo (1)</Marca>
            <Marca on={hoja.tipo_reclamacion === 'queja'}>Queja (2)</Marca>
          </td>
        </tr>
        <tr>
          <td className={`${celda} whitespace-pre-line`} colSpan={2}>
            <strong>Detalle:</strong> {hoja.detalle_reclamacion}
          </td>
        </tr>
        <tr>
          <td className={`${celda} whitespace-pre-line`} colSpan={2}>
            <strong>Pedido:</strong> {hoja.pedido_consumidor}
          </td>
        </tr>
        <tr>
          <td className={celda} colSpan={2}>
            <strong>Conformidad del consumidor:</strong> registrada electrónicamente con aceptación expresa.
          </td>
        </tr>
      </Seccion>

      <Seccion n={5} titulo="Observaciones y acciones adoptadas por el proveedor">
        <tr>
          <td className={celda}>
            <strong>Estado:</strong> {{ pendiente: 'Pendiente', en_proceso: 'En proceso', respondido: 'Respondido' }[hoja.estado]}
          </td>
          <td className={celda}>
            <strong>Fecha de respuesta:</strong> {hoja.fecha_respuesta ? formatFechaHora(hoja.fecha_respuesta) : `Pendiente (plazo máx. ${fechaLim})`}
          </td>
        </tr>
        <tr>
          <td className={`${celda} whitespace-pre-line`} colSpan={2}>
            <strong>Respuesta:</strong> {hoja.respuesta_proveedor || 'En atención dentro del plazo legal de 15 días hábiles.'}
          </td>
        </tr>
      </Seccion>

      <TextoLegal className="mt-3 border border-brand-beige bg-brand-cream p-3 text-xs print:bg-white" />
    </div>
  )
}

function Seccion({ n, titulo: t, children }: { n: number; titulo: string; children: React.ReactNode }) {
  return (
    <table className="mt-3 w-full border-collapse">
      <thead>
        <tr>
          <th className={titulo} colSpan={2} scope="colgroup">
            {n}. {t}
          </th>
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  )
}

export function TextoLegal({ className = '' }: { className?: string }) {
  return (
    <div className={`leading-relaxed ${className}`}>
      <p>
        <strong>(1) Reclamo:</strong> disconformidad relacionada con los productos o servicios.
      </p>
      <p>
        <strong>(2) Queja:</strong> disconformidad no relacionada con los productos o servicios; o malestar o descontento respecto a la atención al público.
      </p>
      <p className="mt-1">La formulación del reclamo no impide acudir a otras vías de solución de controversias ni es requisito previo para interponer una denuncia ante el INDECOPI.</p>
      <p>El proveedor debe responder el reclamo o queja en un plazo no mayor a quince (15) días hábiles, improrrogable.</p>
    </div>
  )
}
