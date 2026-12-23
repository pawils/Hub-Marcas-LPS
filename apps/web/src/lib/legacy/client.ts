import 'server-only'
import { z } from 'zod'
import { env } from '@/env'

/**
 * Cliente BFF (Backend-for-Frontend) hacia la API Express legacy.
 *
 * - Solo se ejecuta en el servidor (`server-only`): el navegador nunca ve el
 *   JWT ni la URL interna del backend.
 * - Toda respuesta se valida con Zod: si el legacy cambia su forma, fallamos con
 *   un error claro en vez de mostrar datos corruptos.
 * - Timeout duro para que una caída del legacy no cuelgue la página.
 */

export class LegacyApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly path: string,
  ) {
    super(message)
    this.name = 'LegacyApiError'
  }
}

/** Envoltura estándar `{ success, message? }` que usa todo el legacy. */
const LegacyErrorBody = z.object({ success: z.literal(false).optional(), message: z.string().optional() }).loose()

type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'

interface LegacyRequest<T extends z.ZodType> {
  method?: Method
  /** Cuerpo JSON. Para subir archivos usar `formData`. */
  json?: unknown
  formData?: FormData
  /** JWT del usuario (solo rutas de admin). */
  token?: string
  /** IP real del cliente, reenviada para los límites anti fuerza bruta del legacy. */
  clientIp?: string
  query?: Record<string, string | number | boolean | undefined | null>
  schema: T
}

export async function legacyFetch<T extends z.ZodType>(path: string, req: LegacyRequest<T>): Promise<z.infer<T>> {
  if (!path.startsWith('/')) throw new Error(`Ruta legacy inválida: ${path}`)

  const url = new URL(path, env.LEGACY_API_URL)
  for (const [key, value] of Object.entries(req.query ?? {})) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value))
  }

  const headers = new Headers({ Accept: 'application/json' })
  if (req.token) headers.set('Authorization', `Bearer ${req.token}`)
  if (req.clientIp) headers.set('X-Forwarded-For', req.clientIp)

  let body: BodyInit | undefined
  if (req.formData) {
    body = req.formData
  } else if (req.json !== undefined) {
    headers.set('Content-Type', 'application/json')
    body = JSON.stringify(req.json)
  }

  let res: Response
  try {
    res = await fetch(url, {
      method: req.method ?? 'GET',
      headers,
      body,
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(env.LEGACY_TIMEOUT_MS),
    })
  } catch (err) {
    const reason = err instanceof Error && err.name === 'TimeoutError' ? 'tiempo de espera agotado' : 'sin conexión'
    throw new LegacyApiError(`El servidor de datos no responde (${reason}).`, 503, path)
  }

  const raw: unknown = await res.json().catch(() => null)

  if (!res.ok) {
    const parsedError = LegacyErrorBody.safeParse(raw)
    const message = parsedError.success && parsedError.data.message ? parsedError.data.message : `Error ${res.status}`
    throw new LegacyApiError(message, res.status, path)
  }

  const parsed = req.schema.safeParse(raw)
  if (!parsed.success) {
    // No se registra el cuerpo: puede contener datos personales de clientes.
    console.error('[legacy] respuesta con forma inesperada', { path, issues: parsed.error.issues.slice(0, 5) })
    throw new LegacyApiError('Respuesta inesperada del servidor de datos.', 502, path)
  }
  return parsed.data
}

/** Ruta de un recurso del negocio actual: `/api/negocios/<slug>/<recurso>`. */
export function negocioPath(resource: string, slug: string = env.NEGOCIO_SLUG): string {
  return `/api/negocios/${encodeURIComponent(slug)}/${resource.replace(/^\//, '')}`
}
