import type { EstadoPago, EstadoPedido, TipoEntrega, VerificacionVoucher } from './schema'

/** Tonos semánticos del sistema de diseño del ERP (ver `Badge`). */
export type Tone = 'neutral' | 'info' | 'warning' | 'success' | 'error' | 'primary'

export const ESTADO_PEDIDO_INFO: Record<EstadoPedido, { label: string; paso: string; tone: Tone }> = {
  cotizado: { label: 'Cotizado', paso: '1. Cotizado / Solicitud', tone: 'neutral' },
  reservado: { label: 'Reserva confirmada', paso: '2. Reserva confirmada', tone: 'info' },
  encargado_artesano: { label: 'Encargado a artesano', paso: '3. Encargado a artesano', tone: 'warning' },
  en_produccion: { label: 'En producción', paso: '4. En pintura / acabados', tone: 'warning' },
  recibido_taller: { label: 'Listo en taller', paso: '5. Listo en taller (QA OK)', tone: 'success' },
  enviado: { label: 'Enviado', paso: '6. Enviado (Shalom / courier)', tone: 'primary' },
  entregado: { label: 'Entregado', paso: '7. Entregado', tone: 'success' },
  post_venta: { label: 'Post-venta', paso: '8. Post-venta', tone: 'error' },
  cancelado: { label: 'Cancelado', paso: 'Cancelado', tone: 'error' },
}

export const ESTADO_PAGO_INFO: Record<EstadoPago, { label: string; tone: Tone }> = {
  pendiente: { label: 'Pago pendiente', tone: 'warning' },
  parcial: { label: 'Reserva / parcial', tone: 'info' },
  completo: { label: 'Pagado 100%', tone: 'success' },
}

export const VOUCHER_INFO: Record<VerificacionVoucher, { label: string; tone: Tone }> = {
  pendiente: { label: 'Voucher por revisar', tone: 'neutral' },
  verificado: { label: 'Voucher verificado', tone: 'success' },
  monto_difiere: { label: 'Monto difiere', tone: 'warning' },
  duplicado: { label: 'Voucher duplicado', tone: 'error' },
}

export const ENTREGA_INFO: Record<TipoEntrega, { label: string; corto: string }> = {
  recojo_local: { label: 'Recojo en taller (Trujillo)', corto: 'Recojo Trujillo' },
  provincia: { label: 'Envío a provincia (Shalom)', corto: 'Envío Shalom' },
}
