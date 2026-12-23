import { ArrowLeft } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { requireAuth } from '@/lib/auth/dal'
import { listProductosPim } from '@/lib/pim/api'
import { FICHA_VACIA, sugerenciasClasificacion } from '@/lib/pim/domain'
import { ModuleHeader } from '../../../_components/module-header'
import { FichaForm } from '../_components/ficha-form'

export const metadata: Metadata = { title: 'Nuevo producto' }

export default async function Page() {
  const auth = await requireAuth()
  const productos = await listProductosPim(auth)
  return (
    <div className="flex max-w-4xl flex-col gap-2">
      <Link href="/admin/pim" className="inline-flex w-fit items-center gap-1 text-label-lg text-primary hover:underline">
        <ArrowLeft aria-hidden="true" className="size-4" /> Catálogo PIM
      </Link>
      <ModuleHeader title="Nuevo producto" description="El SKU y el código EAN-13 se asignan automáticamente. Las fotos se agregan al guardar." />
      <FichaForm valores={FICHA_VACIA} sugerencias={sugerenciasClasificacion(productos)} />
    </div>
  )
}
