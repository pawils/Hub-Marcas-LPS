'use client'

import { useActionState } from 'react'
import { LoaderCircle } from 'lucide-react'
import { loginAction, type LoginState } from '@/lib/auth/actions'

const initialState: LoginState = {}

export function LoginForm() {
  const [state, formAction, pending] = useActionState(loginAction, initialState)

  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate>
      <label className="flex flex-col gap-1">
        <span className="text-label-md text-on-surface">Usuario</span>
        <input
          name="username"
          defaultValue={state.username}
          type="text"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          maxLength={60}
          className="h-10 rounded border border-outline-variant bg-surface-lowest px-3 text-body-md text-on-surface focus:border-primary"
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-label-md text-on-surface">Contraseña</span>
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          maxLength={200}
          className="h-10 rounded border border-outline-variant bg-surface-lowest px-3 text-body-md text-on-surface focus:border-primary"
        />
      </label>

      {state.error ? (
        <p role="alert" className="rounded bg-error-container px-3 py-2 text-body-sm text-on-error-container">
          {state.error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="flex h-10 items-center justify-center gap-2 rounded bg-primary text-label-lg text-on-primary transition-colors hover:bg-primary-container disabled:opacity-60"
      >
        {pending ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : null}
        {pending ? 'Ingresando…' : 'Ingresar'}
      </button>
    </form>
  )
}
