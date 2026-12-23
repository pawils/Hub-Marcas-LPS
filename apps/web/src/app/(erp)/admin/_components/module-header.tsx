export function ModuleHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="font-display text-headline-lg text-on-surface">{title}</h1>
        {description ? <p className="mt-1 text-body-md text-on-surface-variant">{description}</p> : null}
      </div>
      {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
    </header>
  )
}

/** Marcador temporal mientras el módulo se migra desde el ERP actual. */
export function ModulePending({ legacyHint }: { legacyHint: string }) {
  return (
    <div className="rounded-md border border-dashed border-outline-variant bg-surface-lowest p-6 text-body-md text-on-surface-variant">
      Módulo en migración. Mientras tanto, sigue disponible en el ERP actual ({legacyHint}).
    </div>
  )
}
