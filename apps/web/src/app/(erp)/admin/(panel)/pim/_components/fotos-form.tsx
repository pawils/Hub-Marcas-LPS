'use client'

import { ArrowLeft, ArrowRight, ImagePlus, LoaderCircle, Trash2 } from 'lucide-react'
import { startTransition, useActionState, useEffect, useRef, useState } from 'react'
import { actualizarFotos, type FichaState } from '@/lib/pim/actions'

const MAX = 6
const LADO_MAX = 1600
const initial: FichaState = {}

type Foto = { kind: 'actual'; url: string } | { kind: 'nueva'; blob: Blob; preview: string }

/** Redimensiona y convierte a WebP en el navegador: subidas livianas y tienda rápida. */
async function comprimir(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file)
  const escala = Math.min(1, LADO_MAX / Math.max(bmp.width, bmp.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bmp.width * escala)
  canvas.height = Math.round(bmp.height * escala)
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height)
  bmp.close()
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('webp'))), 'image/webp', 0.85))
}

export function FotosForm({ id, imagenes }: { id: number; imagenes: string[] }) {
  const [state, action, pending] = useActionState(actualizarFotos, initial)
  const [fotos, setFotos] = useState<Foto[]>(() => imagenes.map((url) => ({ kind: 'actual', url })))
  const [aviso, setAviso] = useState<string | null>(null)
  const [procesando, setProcesando] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  // Tras guardar, la galería se sincroniza con lo que quedó en el servidor (el aviso se conserva).
  const firma = imagenes.join('|')
  const [firmaVista, setFirmaVista] = useState(firma)
  if (firmaVista !== firma) {
    setFirmaVista(firma)
    setFotos(imagenes.map((url) => ({ kind: 'actual', url })))
  }

  // Libera las vistas previas al desmontar.
  const previews = useRef<string[]>([])
  useEffect(() => () => previews.current.forEach((u) => URL.revokeObjectURL(u)), [])

  const cambios = fotos.length !== imagenes.length || fotos.some((f, i) => f.kind === 'nueva' || f.url !== imagenes[i])

  const agregar = async (files: FileList | null) => {
    if (!files?.length) return
    setAviso(null)
    setProcesando(true)
    const nuevas: Foto[] = []
    for (const file of [...files].slice(0, MAX - fotos.length)) {
      try {
        const blob = await comprimir(file)
        const preview = URL.createObjectURL(blob)
        previews.current.push(preview)
        nuevas.push({ kind: 'nueva', blob, preview })
      } catch {
        setAviso(`No se pudo leer "${file.name}". Usa JPG, PNG o WEBP (las fotos HEIC del iPhone: expórtalas como JPG).`)
      }
    }
    if (files.length > MAX - fotos.length) setAviso(`Máximo ${MAX} fotos por producto.`)
    setFotos((prev) => [...prev, ...nuevas].slice(0, MAX))
    setProcesando(false)
    if (input.current) input.current.value = ''
  }

  const mover = (i: number, d: -1 | 1) =>
    setFotos((prev) => {
      const next = [...prev]
      ;[next[i], next[i + d]] = [next[i + d], next[i]]
      return next
    })

  const guardar = () => {
    const fd = new FormData()
    fd.set('id', String(id))
    // El legacy guarda primero las conservadas y luego las nuevas.
    const ordenValido = fotos.findIndex((f) => f.kind === 'nueva') === -1 || fotos.slice(fotos.findIndex((f) => f.kind === 'nueva')).every((f) => f.kind === 'nueva')
    if (!ordenValido) {
      setAviso('Las fotos nuevas se agregan al final. Guarda primero el orden de las actuales y luego súbelas, o ubícalas al final.')
      return
    }
    fd.set('conservar', JSON.stringify(fotos.flatMap((f) => (f.kind === 'actual' ? [f.url] : []))))
    fotos.forEach((f, n) => f.kind === 'nueva' && fd.append('fotos', f.blob, `foto-${n}.webp`))
    startTransition(() => action(fd))
  }

  return (
    <section className="rounded-md border border-outline-variant bg-surface-lowest p-4" aria-label="Fotos del producto">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-display text-title-sm text-on-surface">Fotos ({fotos.length}/{MAX})</h2>
        <span className="text-body-sm text-on-surface-variant">La primera es la portada.</span>
      </div>
      <ul className="grid grid-cols-3 gap-2">
        {fotos.map((f, i) => (
          <li key={f.kind === 'actual' ? f.url : f.preview} className="group relative overflow-hidden rounded border border-outline-variant">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={f.kind === 'actual' ? f.url : f.preview} alt={`Foto ${i + 1}`} className="aspect-square w-full object-cover" />
            {i === 0 ? <span className="absolute top-1 left-1 rounded bg-primary px-1.5 text-label-sm text-on-primary">Portada</span> : null}
            {f.kind === 'nueva' ? <span className="absolute top-1 right-1 rounded bg-success-container px-1.5 text-label-sm text-on-success-container">Nueva</span> : null}
            <div className="absolute inset-x-0 bottom-0 flex justify-between bg-inverse-surface/70 p-1">
              <button type="button" disabled={i === 0} onClick={() => mover(i, -1)} aria-label={`Mover foto ${i + 1} a la izquierda`} className="rounded p-1 text-inverse-on-surface disabled:opacity-30">
                <ArrowLeft aria-hidden="true" className="size-4" />
              </button>
              <button type="button" onClick={() => setFotos((p) => p.filter((_, j) => j !== i))} aria-label={`Quitar foto ${i + 1}`} className="rounded p-1 text-inverse-on-surface">
                <Trash2 aria-hidden="true" className="size-4" />
              </button>
              <button type="button" disabled={i === fotos.length - 1} onClick={() => mover(i, 1)} aria-label={`Mover foto ${i + 1} a la derecha`} className="rounded p-1 text-inverse-on-surface disabled:opacity-30">
                <ArrowRight aria-hidden="true" className="size-4" />
              </button>
            </div>
          </li>
        ))}
        {fotos.length < MAX ? (
          <li>
            <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded border border-dashed border-outline text-center text-body-sm text-on-surface-variant hover:border-primary hover:text-primary">
              {procesando ? <LoaderCircle aria-hidden="true" className="size-5 animate-spin" /> : <ImagePlus aria-hidden="true" className="size-5" />}
              Agregar
              <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={(e) => void agregar(e.target.files)} />
            </label>
          </li>
        ) : null}
      </ul>
      {aviso ? <p className="mt-2 text-body-sm text-on-warning-container">{aviso}</p> : null}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="button" onClick={guardar} disabled={!cambios || pending || procesando} className="inline-flex h-9 items-center gap-2 rounded bg-primary px-3 text-label-lg text-on-primary hover:bg-primary-container disabled:opacity-50">
          {pending ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : null}
          Guardar fotos
        </button>
        {state.message ? (
          <p role="status" className={`text-body-sm ${state.ok ? 'text-success' : 'text-error'}`}>
            {state.message}
          </p>
        ) : null}
      </div>
    </section>
  )
}
