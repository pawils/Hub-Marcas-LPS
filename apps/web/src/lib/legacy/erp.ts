import 'server-only'
import { redirect } from 'next/navigation'
import type { z } from 'zod'
import type { AuthContext } from '@/lib/auth/dal'
import { LegacyApiError, legacyFetch, negocioPath } from './client'

/**
 * Llama a un recurso del negocio del usuario con su token. Si el token expiró
 * (401), vuelve al login. Recibe el `AuthContext` ya validado por `requireAuth()`.
 */
export async function erpFetch<T extends z.ZodType>(
  auth: AuthContext,
  resource: string,
  req: Omit<Parameters<typeof legacyFetch<T>>[1], 'token'>,
): Promise<z.infer<T>> {
  try {
    return await legacyFetch(negocioPath(resource, auth.user.negocioSlug), { ...req, token: auth.token })
  } catch (err) {
    if (err instanceof LegacyApiError && err.status === 401) redirect('/admin/login')
    throw err
  }
}
