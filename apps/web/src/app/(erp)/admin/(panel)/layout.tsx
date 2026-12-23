import { LogOut } from 'lucide-react'
import { logoutAction } from '@/lib/auth/actions'
import { getCurrentUser } from '@/lib/auth/dal'
import { MobileNav } from '../_components/mobile-nav'
import { SidebarNav } from '../_components/sidebar-nav'

/**
 * Layout compartido de los 8 módulos: sidebar fijo + barra superior.
 * `getCurrentUser()` valida la sesión cifrada en el servidor; sin sesión
 * válida redirige al login antes de renderizar cualquier dato.
 */
export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser()

  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-6 border-r border-outline-variant bg-surface-lowest p-4 lg:flex">
        <Brand negocio={user.negocioNombre} />
        <SidebarNav />
        <div className="mt-auto">
          <UserCard username={user.username} role={user.role} />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 flex h-14 items-center gap-3 border-b border-outline-variant bg-surface-lowest/95 px-4 backdrop-blur lg:hidden">
          <MobileNav />
          <Brand negocio={user.negocioNombre} />
        </header>
        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  )
}

function Brand({ negocio }: { negocio: string }) {
  return (
    <div className="flex items-center gap-2">
      <span
        aria-hidden="true"
        className="grid size-8 place-items-center rounded bg-primary font-display text-title-sm text-on-primary"
      >
        LP
      </span>
      <div className="min-w-0">
        <p className="font-display text-title-md leading-tight text-on-surface">ERP</p>
        <p className="truncate text-body-sm text-on-surface-variant">{negocio}</p>
      </div>
    </div>
  )
}

function UserCard({ username, role }: { username: string; role: string }) {
  return (
    <div className="flex items-center justify-between gap-2 rounded border border-outline-variant bg-surface-low p-3">
      <div className="min-w-0">
        <p className="truncate text-label-lg text-on-surface">{username}</p>
        <p className="text-label-sm uppercase text-on-surface-variant">{role === 'superadmin' ? 'Superadmin' : 'Administrador'}</p>
      </div>
      <form action={logoutAction}>
        <button
          type="submit"
          aria-label="Cerrar sesión"
          title="Cerrar sesión"
          className="grid size-8 place-items-center rounded text-on-surface-variant hover:bg-surface-container hover:text-error"
        >
          <LogOut aria-hidden="true" className="size-4" />
        </button>
      </form>
    </div>
  )
}
