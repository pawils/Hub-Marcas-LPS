'use server'

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { env } from '@/env'
import { getClientIp } from '@/lib/http/client-ip'
import { LegacyApiError, legacyFetch } from '@/lib/legacy/client'
import { readJwtExpiry } from './jwt'
import { getSession, SESSION_TTL_SECONDS } from './session'

const LoginInput = z.object({
  username: z.string().trim().toLowerCase().min(2).max(60),
  password: z.string().min(1).max(200),
})

const LoginResponse = z.object({
  success: z.literal(true),
  token: z.string().min(20),
  role: z.enum(['superadmin', 'negocio']),
  negocioSlug: z.string().nullable(),
  negocioNombre: z.string().nullable(),
})

export interface LoginState {
  error?: string
  /** Se devuelve para no obligar a reescribir el usuario tras un error. */
  username?: string
}

/**
 * Login del ERP. La protección CSRF de las Server Actions la aplica Next.js
 * (compara `Origin` con `Host`); los intentos los limita el legacy por IP real.
 */
export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const input = LoginInput.safeParse({
    username: formData.get('username'),
    password: formData.get('password'),
  })
  const typedUsername = String(formData.get('username') ?? '').slice(0, 60)
  if (!input.success) return { error: 'Ingresa tu usuario y contraseña.', username: typedUsername }

  let data: z.infer<typeof LoginResponse>
  try {
    data = await legacyFetch('/api/negocios/auth/login', {
      method: 'POST',
      json: input.data,
      clientIp: getClientIp(await headers()),
      schema: LoginResponse,
    })
  } catch (err) {
    if (err instanceof LegacyApiError) {
      if (err.status === 401 || err.status === 400) return { error: 'Usuario o contraseña incorrectos.', username: typedUsername }
      if (err.status === 429) return { error: 'Demasiados intentos. Espera 15 minutos e inténtalo de nuevo.', username: typedUsername }
    }
    return { error: 'No pudimos iniciar sesión. Inténtalo en unos minutos.', username: typedUsername }
  }

  const session = await getSession()
  session.token = data.token
  session.role = data.role
  session.username = input.data.username
  session.negocioSlug = data.negocioSlug ?? env.NEGOCIO_SLUG
  session.negocioNombre = data.negocioNombre ?? undefined
  session.expiresAt = readJwtExpiry(data.token) ?? Date.now() + SESSION_TTL_SECONDS * 1000
  await session.save()

  redirect('/admin')
}

export async function logoutAction(): Promise<void> {
  const session = await getSession()
  session.destroy()
  redirect('/admin/login')
}
