import 'server-only'
import { io } from 'next/cache'
import { cookies } from 'next/headers'
import { getIronSession, type SessionOptions } from 'iron-session'
import { env } from '@/env'

/**
 * Sesión del ERP en una cookie CIFRADA (iron-session, AES-256-GCM).
 *
 * - `httpOnly`: JavaScript del navegador no puede leerla (mitiga robo por XSS).
 * - `secure` + prefijo `__Host-` en producción: solo HTTPS, sin `Domain`, ligada
 *   al host exacto.
 * - `sameSite: 'lax'`: el navegador no la envía en peticiones cross-site (CSRF).
 * - El JWT del legacy vive DENTRO de la cookie cifrada: nunca llega al navegador
 *   en claro, a diferencia del `localStorage` del ERP actual.
 */

export type Role = 'superadmin' | 'negocio'

export interface ErpSession {
  token?: string
  role?: Role
  username?: string
  negocioSlug?: string
  negocioNombre?: string
  /** Epoch en ms; coincide con el `exp` del JWT del legacy. */
  expiresAt?: number
}

const isProd = env.NODE_ENV === 'production'

/** 12 h, igual que el JWT del legacy (`TOKEN_EXPIRES_IN`). */
export const SESSION_TTL_SECONDS = 12 * 60 * 60

export const SESSION_COOKIE_NAME = isProd ? '__Host-erp_session' : 'erp_session'

const sessionOptions: SessionOptions = {
  password: env.SESSION_SECRET,
  cookieName: SESSION_COOKIE_NAME,
  ttl: SESSION_TTL_SECONDS,
  cookieOptions: {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
  },
}

export async function getSession() {
  const store = await cookies()
  // iron-session consulta el reloj (Date.now) para validar el vencimiento:
  // io() indica a Cache Components que es un valor por petición, no del shell estático.
  await io()
  return getIronSession<ErpSession>(store, sessionOptions)
}
