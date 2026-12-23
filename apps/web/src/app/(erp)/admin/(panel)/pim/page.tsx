import type { Metadata } from 'next'
import { requireAuth } from '@/lib/auth/dal'
import { ModuleHeader, ModulePending } from '../../_components/module-header'

export const metadata: Metadata = { title: 'Catálogo PIM' }

export default async function Page() {
  // Cada página valida la sesión: el layout se renderiza en paralelo y no protege a la página.
  await requireAuth()
  return (
    <>
      <ModuleHeader title="Catálogo PIM" description="Productos, variantes, fotos, precios y preventa." />
      <ModulePending legacyHint="/registros" />
    </>
  )
}
