import type { VentasMes } from '@/lib/dashboard/domain'
import { formatSoles } from '@/lib/pedidos/domain'

const W = 600
const H = 220
const TOP = 28
const BOTTOM = 28
const R = 4

/** Barra con solo las esquinas superiores redondeadas, anclada a la línea base. */
function barra(x: number, y: number, w: number, h: number): string {
  const r = Math.min(R, h, w / 2)
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`
}

/**
 * Ventas por mes (una serie: sin leyenda). Etiquetas de valor solo en el mes
 * actual y en el máximo; el resto, al pasar el cursor (<title>) y en la tabla.
 */
export function VentasChart({ meses, enCurso = true }: { meses: VentasMes[]; enCurso?: boolean }) {
  const max = Math.max(1, ...meses.map((m) => m.ventasCents))
  const iMax = meses.findIndex((m) => m.ventasCents === max)
  const slot = W / meses.length
  const bw = Math.min(56, slot * 0.5)
  const base = H - BOTTOM
  const alto = base - TOP
  const ultimo = meses.length - 1
  const actual = enCurso ? ultimo : -1

  return (
    <figure className="flex flex-col gap-2">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Ventas por mes: ${meses.map((m) => `${m.label} ${formatSoles(m.ventasCents)}`).join(', ')}`}>
        <line x1={0} x2={W} y1={base} y2={base} className="stroke-outline-variant" strokeWidth={1} />
        {meses.map((m, i) => {
          const h = Math.round((m.ventasCents / max) * alto)
          const x = i * slot + (slot - bw) / 2
          const etiqueta = i === ultimo || i === iMax
          return (
            <g key={m.ym} className="group">
              <title>{`${m.label}${i === actual ? ' (en curso)' : ''}: ${formatSoles(m.ventasCents)} · ${m.pedidos} pedidos`}</title>
              {/* Zona de hover más grande que la barra. */}
              <rect x={i * slot} y={TOP} width={slot} height={alto} className="fill-transparent" />
              {h > 0 ? <path d={barra(x, base - h, bw, h)} className={`fill-primary transition-opacity group-hover:opacity-80 ${i === actual ? 'opacity-70' : ''}`} /> : null}
              {etiqueta && m.ventasCents > 0 ? (
                <text x={x + bw / 2} y={base - h - 8} textAnchor="middle" className="fill-on-surface text-[13px] font-semibold tabular-nums">
                  {formatSoles(m.ventasCents).replace(/\.00$/, '')}
                </text>
              ) : null}
              <text x={x + bw / 2} y={H - 8} textAnchor="middle" className="fill-on-surface-variant text-[12px]">
                {i === actual ? `${m.label}*` : m.label}
              </text>
            </g>
          )
        })}
      </svg>
      <figcaption className="text-body-sm text-on-surface-variant">{enCurso ? '* Mes en curso. ' : ''}Ventas de productos sin cancelados; el flete se paga en destino.</figcaption>
      <table className="sr-only">
        <caption>Ventas por mes</caption>
        <thead>
          <tr>
            <th scope="col">Mes</th>
            <th scope="col">Ventas</th>
            <th scope="col">Pedidos</th>
          </tr>
        </thead>
        <tbody>
          {meses.map((m) => (
            <tr key={m.ym}>
              <th scope="row">{m.label}</th>
              <td>{formatSoles(m.ventasCents)}</td>
              <td>{m.pedidos}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}
