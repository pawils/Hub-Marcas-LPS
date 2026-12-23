import type { Metadata } from 'next'
import { requireAuth } from '@/lib/auth/dal'
import { ModuleHeader, ModulePending } from '../../_components/module-header'

export const metadata: Metadata = { title: 'Talleres & Links' }

export default async function Page() {
  // Cada página valida la sesión: el layout se renderiza en paralelo y no protege a la página.
  await requireAuth()
  return (
    <>
      <ModuleHeader title="Talleres & Links" description="Talleres presenciales y enlaces de inscripción." />
      <ModulePending legacyHint="/registros" />
    </>
  )
}
