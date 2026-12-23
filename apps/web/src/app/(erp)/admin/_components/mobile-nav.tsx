'use client'

import { useState } from 'react'
import { Menu, X } from 'lucide-react'
import { SidebarNav } from './sidebar-nav'

/** Menú lateral deslizable para móvil (el sidebar fijo se oculta en pantallas pequeñas). */
export function MobileNav() {
  const [open, setOpen] = useState(false)

  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Abrir menú"
        aria-expanded={open}
        className="grid size-9 place-items-center rounded text-on-surface hover:bg-surface-container"
      >
        <Menu aria-hidden="true" className="size-5" />
      </button>

      {open ? (
        <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label="Menú">
          <button
            type="button"
            aria-label="Cerrar menú"
            className="absolute inset-0 bg-inverse-surface/40"
            onClick={() => setOpen(false)}
          />
          <div className="relative flex w-72 max-w-[85vw] flex-col gap-4 bg-surface-lowest p-4 shadow-xl">
            <div className="flex items-center justify-between">
              <span className="font-display text-title-md text-on-surface">Módulos</span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Cerrar menú"
                className="grid size-9 place-items-center rounded hover:bg-surface-container"
              >
                <X aria-hidden="true" className="size-5" />
              </button>
            </div>
            <SidebarNav onNavigate={() => setOpen(false)} />
          </div>
        </div>
      ) : null}
    </div>
  )
}
