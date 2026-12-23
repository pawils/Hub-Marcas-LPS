import type { Metadata } from 'next'
import { requireAuth } from '@/lib/auth/dal'
import { ModuleHeader, ModulePending } from '../../_components/module-header'

export const metadata: Metadata = { title: 'Reclamaciones' }

export default async function Page() {
  // Cada página valida la sesión: el layout se renderiza en paralelo y no protege a la página.
  await requireAuth()
  return (
    <>
      <ModuleHeader title="Reclamaciones" description="Libro de Reclamaciones Virtual." />
      <ModulePending legacyHint="/registros" />
    </>
  )
}
