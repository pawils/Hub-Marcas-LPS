import type { NextRequest } from 'next/server'
import { rangos } from '@/lib/bi/domain'
import { parseFiltrosBi } from '@/lib/bi/filters'
import { XLSX_TYPE } from '@/lib/legacy/client'
import { serveLegacyFile } from '@/lib/legacy/binary-response'
import { limaYmd } from '@/lib/pedidos/domain'

/** Reporte de ventas del legacy (desglose por ítem, SKU y conciliación) para el período elegido. */
export async function GET(request: NextRequest) {
  const { periodo } = parseFiltrosBi(Object.fromEntries(request.nextUrl.searchParams))
  const hoy = limaYmd(new Date())
  const { actual } = rangos(periodo, hoy)
  const q = new URLSearchParams()
  if (actual.desde) q.set('desde', actual.desde)
  if (actual.hasta) q.set('hasta', actual.hasta)
  const sufijo = q.size ? `?${q}` : ''
  return serveLegacyFile(`ventas/export.xlsx${sufijo}`, {
    allowed: XLSX_TYPE,
    downloadName: `ventas-${actual.desde ?? 'inicio'}-a-${actual.hasta ?? hoy}.xlsx`,
    maxBytes: 20 * 1024 * 1024,
  })
}
