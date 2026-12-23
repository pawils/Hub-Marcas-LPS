import { XLSX_TYPE } from '@/lib/legacy/client'
import { serveLegacyFile } from '@/lib/legacy/binary-response'
import { limaYmd } from '@/lib/pedidos/domain'

/** Todas las inscripciones en Excel (celdas neutralizadas contra fórmulas en el legacy). */
export async function GET() {
  return serveLegacyFile('inscripciones/export.xlsx', {
    allowed: XLSX_TYPE,
    downloadName: `inscripciones-${limaYmd(new Date())}.xlsx`,
    maxBytes: 20 * 1024 * 1024,
  })
}
