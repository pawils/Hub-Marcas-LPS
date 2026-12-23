import { z } from 'zod'

/** Contratos mínimos (solo lectura) de los módulos que aún no se migran. */

const Texto = z.string().nullable().optional().transform((v) => v ?? null)

export const ReclamacionSchema = z
  .object({
    id: z.number().int(),
    numero_hoja: Texto,
    consumidor_nombre: Texto,
    tipo_reclamacion: Texto,
    estado: z.string(),
    fecha_limite_respuesta: Texto,
    dias_habiles_restantes: z.coerce.number().int().nullable().catch(null),
    created_at: z.string(),
  })
  .loose()
export type Reclamacion = z.infer<typeof ReclamacionSchema>

export const ReclamacionesResponseSchema = z.object({ success: z.literal(true), reclamaciones: z.array(ReclamacionSchema) })

export const TallerSchema = z
  .object({
    id: z.number().int(),
    nombre: z.string(),
    fecha: z.string(),
    hora: Texto,
    activo: z.boolean().nullable().catch(true),
    inscritos: z.coerce.number().int().catch(0),
  })
  .loose()
export type Taller = z.infer<typeof TallerSchema>

export const TalleresResponseSchema = z.object({ success: z.literal(true), talleres: z.array(TallerSchema) })
