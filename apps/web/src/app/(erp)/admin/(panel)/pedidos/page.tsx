import type { Metadata } from 'next'
import { requireAuth } from '@/lib/auth/dal'
import { ModuleHeader, ModulePending } from '../../_components/module-header'

export const metadata: Metadata = { title: 'Pedidos & Reservas' }

export default async function Page() {
  // Cada página valida la sesión: el layout se renderiza en paralelo y no protege a la página.
  await requireAuth()
  return (
    <>
      <ModuleHeader title="Pedidos & Reservas" description="Adelantos de S/ 30, saldos pendientes, estados de taller y envíos." />
      <ModulePending legacyHint="/registros" />
    </>
  )
}
