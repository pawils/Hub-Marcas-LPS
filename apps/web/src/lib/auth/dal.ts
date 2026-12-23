import 'server-only'
import { redirect } from 'next/navigation'
import { getSession, type Role } from './session'

/**
 * Data Access Layer de autenticación: el ÚNICO lugar donde se decide si hay un
 * usuario válido. Toda página, Server Action o Route Handler del ERP debe pasar
 * por aquí, cerca de los datos (el `proxy.ts` solo hace una comprobación
 * optimista y no es una barrera de seguridad por sí mismo).
 */

export interface ErpUser {
  username: string
  role: Role
  negocioSlug: string
  negocioNombre: string
}

export interface AuthContext {
  user: ErpUser
  /** JWT para llamar al legacy. Nunca debe pasarse a un Client Component. */
  token: string
}

/** Devuelve el usuario y su token, o redirige al login si no hay sesión válida. */
export async function requireAuth(): Promise<AuthContext> {
  const session = await getSession()
  const { token, role, username, negocioSlug, negocioNombre, expiresAt } = session

  if (!token || !role || !username || !negocioSlug || !expiresAt || expiresAt <= Date.now()) {
    redirect('/admin/login')
  }

  return {
    token,
    user: { username, role, negocioSlug, negocioNombre: negocioNombre ?? negocioSlug },
  }
}

/** Solo los datos públicos del usuario, seguros para enviar a la interfaz. */
export async function getCurrentUser(): Promise<ErpUser> {
  const { user } = await requireAuth()
  return user
}
