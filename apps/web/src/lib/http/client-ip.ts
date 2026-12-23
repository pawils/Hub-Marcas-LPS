/**
 * IP real del cliente para reenviarla al backend legacy (sus límites anti fuerza
 * bruta son por IP). Sin esto, todas las peticiones llegarían con la IP del
 * servidor Next y un atacante podría bloquear el login de todos los usuarios.
 *
 * Seguridad: el cliente puede inventar `X-Forwarded-For`, así que NO se usa la
 * primera entrada. Se toma la ÚLTIMA, que es la que añade el proxy de la
 * plataforma (Railway) justo antes de Next y no es falsificable por el cliente.
 */
const IP_PATTERN = /^[0-9a-fA-F:.]{3,45}$/

export function getClientIp(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-for')
  if (forwarded) {
    const hops = forwarded
      .split(',')
      .map((h) => h.trim())
      .filter(Boolean)
    const last = hops.at(-1)
    if (last && IP_PATTERN.test(last)) return last
  }
  const realIp = headers.get('x-real-ip')?.trim()
  if (realIp && IP_PATTERN.test(realIp)) return realIp
  return '127.0.0.1'
}
