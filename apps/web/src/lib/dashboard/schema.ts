import { z } from 'zod'

/** Contratos mínimos (solo lectura) de los módulos que aún no se migran. */

const Texto = z.string().nullable().optional().transform((v) => v ?? null)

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
