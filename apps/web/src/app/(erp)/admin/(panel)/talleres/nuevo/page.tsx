import { ArrowLeft } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { requireAuth } from '@/lib/auth/dal'
import { ModuleHeader } from '../../../_components/module-header'
import { TallerForm } from '../_components/taller-form'

export const metadata: Metadata = { title: 'Nuevo taller' }

export default async function Page() {
  await requireAuth()
  return (
    <>
      <Link href="/admin/talleres" className="inline-flex w-fit items-center gap-1 text-label-md text-primary hover:underline">
        <ArrowLeft aria-hidden="true" className="size-3.5" /> Talleres
      </Link>
      <ModuleHeader title="Nuevo taller" description="Al crearlo visible, aparece de inmediato en el formulario público de inscripción." />
      <div className="max-w-3xl">
        <TallerForm valores={{ nombre: '', fecha: '', hora: '', ubicacion: '', precio: '', es_para_ninos: false, activo: true }} />
      </div>
    </>
  )
}
