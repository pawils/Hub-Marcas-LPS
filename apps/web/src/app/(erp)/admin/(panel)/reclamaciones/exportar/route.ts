import { XLSX_TYPE } from '@/lib/legacy/client'
import { serveLegacyFile } from '@/lib/legacy/binary-response'
import { limaYmd } from '@/lib/pedidos/domain'

/** Libro completo en Excel (para fiscalizaciones de INDECOPI). Siempre como descarga. */
export async function GET() {
  return serveLegacyFile('reclamaciones/admin/export.xlsx', {
    allowed: XLSX_TYPE,
    downloadName: `libro-reclamaciones-${limaYmd(new Date())}.xlsx`,
    maxBytes: 20 * 1024 * 1024,
  })
}
