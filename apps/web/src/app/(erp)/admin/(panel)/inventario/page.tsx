import type { Metadata } from 'next'
import { requireAuth } from '@/lib/auth/dal'
import { ModuleHeader, ModulePending } from '../../_components/module-header'

export const metadata: Metadata = { title: 'Inventario & WMS' }

export default async function Page() {
  // Cada página valida la sesión: el layout se renderiza en paralelo y no protege a la página.
  await requireAuth()
  return (
    <>
      <ModuleHeader title="Inventario & WMS" description="Stock físico frente a comprometido en reservas." />
      <ModulePending legacyHint="/registros" />
    </>
  )
}
