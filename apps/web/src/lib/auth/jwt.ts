/**
 * Lee la fecha de expiración (`exp`) de un JWT SIN verificar la firma.
 * Solo sirve para saber cuándo pedir un nuevo login; la verificación real la
 * hace el backend legacy en cada llamada.
 */
export function readJwtExpiry(token: string): number | undefined {
  const payload = token.split('.')[1]
  if (!payload) return undefined
  try {
    const json = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { exp?: unknown }
    return typeof json.exp === 'number' && Number.isFinite(json.exp) ? json.exp * 1000 : undefined
  } catch {
    return undefined
  }
}
