import 'server-only'
import { z } from 'zod'

/**
 * Variables de entorno del servidor, validadas al arrancar.
 * Si falta algo crítico (p. ej. SESSION_SECRET), la app falla rápido en vez de
 * correr con una configuración insegura.
 */
const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  /** URL interna del backend Express legacy (en Railway: http://<servicio>.railway.internal:<puerto>). */
  LEGACY_API_URL: z.url().default('http://localhost:3000'),
  /** Secreto para cifrar la cookie de sesión del ERP (mínimo 32 caracteres aleatorios). */
  SESSION_SECRET: z.string().min(32, 'SESSION_SECRET debe tener al menos 32 caracteres'),
  /** Empresa (tenant) que atiende esta instancia de la tienda. */
  NEGOCIO_SLUG: z
    .string()
    .regex(/^[a-z0-9-]{2,60}$/)
    .default('artesanitas'),
  /** URL pública de la tienda (enlaces para compartir: inscripción a talleres, productos). */
  PUBLIC_SITE_URL: z.url().default('https://artesanitas.lospilares.pe'),
  /** Tiempo máximo de espera de una llamada al legacy, en ms. */
  LEGACY_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).default(15000),
})

export type Env = z.infer<typeof EnvSchema>

function loadEnv(): Env {
  const parsed = EnvSchema.safeParse(process.env)
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')
    throw new Error(`Configuración inválida del servidor: ${issues}`)
  }
  return parsed.data
}

export const env = loadEnv()
