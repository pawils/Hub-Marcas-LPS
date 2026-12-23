import {
  BookOpenText,
  ChartColumn,
  ClipboardList,
  LayoutDashboard,
  type LucideIcon,
  Palette,
  Tags,
  UserPlus,
  Warehouse,
} from 'lucide-react'

export interface NavItem {
  href: string
  label: string
  icon: LucideIcon
}

/** Los 8 módulos del ERP, en el mismo orden que el ERP actual. */
export const NAV_ITEMS: readonly NavItem[] = [
  { href: '/admin', label: 'Entorno General', icon: LayoutDashboard },
  { href: '/admin/pedidos', label: 'Pedidos & Reservas', icon: ClipboardList },
  { href: '/admin/inventario', label: 'Inventario & WMS', icon: Warehouse },
  { href: '/admin/pim', label: 'Catálogo PIM', icon: Tags },
  { href: '/admin/bi', label: 'BI & Rentabilidad', icon: ChartColumn },
  { href: '/admin/talleres', label: 'Talleres & Links', icon: Palette },
  { href: '/admin/inscripciones', label: 'Inscripciones', icon: UserPlus },
  { href: '/admin/reclamaciones', label: 'Reclamaciones', icon: BookOpenText },
]

export function isActive(pathname: string, href: string): boolean {
  return href === '/admin' ? pathname === '/admin' : pathname === href || pathname.startsWith(`${href}/`)
}
