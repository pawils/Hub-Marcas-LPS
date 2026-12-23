import type { Metadata } from 'next'
import { requireAuth } from '@/lib/auth/dal'
import { ModuleHeader, ModulePending } from '../../_components/module-header'

export const metadata: Metadata = { title: 'BI & Rentabilidad' }

export default async function Page() {
  // Cada página valida la sesión: el layout se renderiza en paralelo y no protege a la página.
  await requireAuth()
  return (
    <>
      <ModuleHeader title="BI & Rentabilidad" description="Ventas, márgenes y colecciones." />
      <ModulePending legacyHint="/registros" />
    </>
  )
}
