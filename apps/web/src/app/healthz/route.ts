/**
 * Healthcheck de Railway: responde si el servidor Next está arriba. No consulta al legacy
 * para que una caída de este no impida desplegar la tienda (ni la deje fuera de rotación).
 */
export function GET() {
  return Response.json({ ok: true, servicio: 'tienda-next' }, { headers: { 'Cache-Control': 'no-store' } })
}
