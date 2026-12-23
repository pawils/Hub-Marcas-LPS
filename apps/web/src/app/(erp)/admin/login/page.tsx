import type { Metadata } from 'next'
import { LoginForm } from './login-form'

export const metadata: Metadata = { title: 'Iniciar sesión' }

export default function LoginPage() {
  return (
    <main className="grid min-h-dvh place-items-center bg-background p-4">
      <div className="w-full max-w-sm rounded-md border border-outline-variant bg-surface-lowest p-6 shadow-sm">
        <div className="mb-6 flex items-center gap-2">
          <span
            aria-hidden="true"
            className="grid size-9 place-items-center rounded bg-primary font-display text-title-md text-on-primary"
          >
            LP
          </span>
          <div>
            <p className="font-display text-headline-md text-on-surface">ERP Hub Marcas LPS</p>
            <p className="text-body-sm text-on-surface-variant">Acceso para administradores</p>
          </div>
        </div>
        <LoginForm />
      </div>
    </main>
  )
}
