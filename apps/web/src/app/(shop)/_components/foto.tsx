import Image from 'next/image'
import { LOGO } from '@/lib/tienda/domain'

/**
 * Foto de producto. Las estáticas (`/imagenes/...`) pasan por el optimizador de Next
 * (AVIF/WebP al tamaño justo); las subidas desde el PIM ya son WebP comprimido.
 */
export function Foto({ src, alt, sizes, priority = false, className = '' }: { src: string; alt: string; sizes: string; priority?: boolean; className?: string }) {
  const optimizable = src.startsWith('/imagenes/') && !src.includes('?')
  return (
    <Image
      src={src || LOGO}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      unoptimized={!optimizable}
      className={`object-cover ${className}`}
    />
  )
}
