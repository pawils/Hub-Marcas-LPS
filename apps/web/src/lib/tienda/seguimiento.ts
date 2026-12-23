import { z } from 'zod'

/** Pedido tal como lo devuelve el público `GET /pedidos/seguimiento?q=` del legacy. */
const Monto = z.coerce.number().catch(0)
export const PedidoSeguimientoSchema = z
  .object({
    codigo_pedido: z.string().min(1),
    producto_nombre: z.string().nullable().catch(null),
    cantidad: z.coerce.number().int().catch(1),
    items: z
      .array(z.object({ nombre: z.string().catch('Pieza'), cantidad: z.coerce.number().int().catch(1), precio: Monto }).loose())
      .catch([]),
    producto_precio: Monto,
    monto_pagado: Monto,
    costo_envio: Monto,
    saldo_pendiente: Monto,
    tipo_entrega: z.string().catch(''),
    fecha_entrega: z.string().nullable().catch(null),
    sede_shalom: z.string().nullable().catch(null),
    ciudad_destino: z.string().nullable().catch(null),
    estado_pedido: z.string().catch(''),
    etapa_artesano: z.string().catch(''),
    guia_envio: z.string().nullable().catch(null),
    empresa_envio: z.string().nullable().catch(null),
    mp_habilitado: z.boolean().catch(false),
  })
  .loose()
export type PedidoSeguimiento = z.infer<typeof PedidoSeguimientoSchema>

export const RespuestaSeguimientoSchema = z.object({ success: z.literal(true), pedidos: z.array(PedidoSeguimientoSchema) })

/** 5 etapas para el cliente (mismas que el seguimiento legacy). */
export const ETAPAS = [
  { titulo: 'Pedido en producción', detalle: 'Tu pedido fue confirmado e ingresó a modelado y horneado artesanal.' },
  { titulo: 'Pintado y acabados', detalle: 'Tus piezas están en pintura a mano, detalles y control de calidad.' },
  { titulo: 'Pedido listo', detalle: 'Superó el control de calidad del taller y está listo para entrega o despacho.' },
  { titulo: 'En camino', detalle: 'Va hacia tu ciudad con la agencia (Shalom u otra courier), con embalaje protector.' },
  { titulo: 'Entregado', detalle: '¡Pedido entregado! Seguimos atentos a tu experiencia.' },
] as const

/** Índice de etapa actual (0–4), igual que el legacy; `null` si está cancelado. */
export function etapaActual(p: Pick<PedidoSeguimiento, 'estado_pedido' | 'etapa_artesano'>): number | null {
  const e = p.estado_pedido
  const a = p.etapa_artesano
  if (e === 'cancelado') return null
  if (e === 'entregado' || e === 'post_venta') return 4
  if (e === 'enviado') return 3
  if (e === 'recibido_taller' || a === 'enviado_taller') return 2
  if (e === 'en_produccion' || a === 'pintado_acabados' || a === 'listo_revision_qa') return 1
  return 0
}

/** Código de pedido (PREFIJO-AAMM-NNNN, o ART-AAAA-NNNN antiguo) o DNI de 8 dígitos. */
export function normalizarConsulta(raw: string): { ok: true; q: string; tipo: 'codigo' | 'dni' } | { ok: false; error: string } {
  const limpio = raw.trim().toUpperCase().replace(/\s+/g, '')
  if (/^\d{8}$/.test(limpio)) return { ok: true, q: limpio, tipo: 'dni' }
  if (/^[A-Z]{2,5}-\d{4}-[A-Z0-9]{3,8}$/.test(limpio)) return { ok: true, q: limpio, tipo: 'codigo' }
  return { ok: false, error: 'Ingresa tu código de pedido (ej. DAP-1226-0138) o tu DNI de 8 dígitos.' }
}
