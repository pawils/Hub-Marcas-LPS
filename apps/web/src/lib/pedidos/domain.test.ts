import { describe, expect, it } from 'vitest'
import {
  alertaCobranza,
  buildCatalogIndex,
  calcularTotales,
  coincideBusqueda,
  dateOnly,
  filtrarYOrdenar,
  limaYmd,
  paginar,
  resumir,
  toCents,
  toPedidoView,
} from './domain'
import { filtrosToQuery, parseFiltros } from './filters'
import { PedidoLegacySchema, type ProductoRef } from './schema'

const catalogo: ProductoRef[] = [
  { id: 10, slug: 'taza-rapunzel-palo-rosa-sin-plato', sku: '10224', nombre: 'Taza Rapunzel Borgoña sin Líneas', imagenes: ['/img/borgona.jpg'], activo: true },
  { id: 11, slug: 'taza-van-gogh', sku: '10233', nombre: 'Taza Van Gogh', imagenes: [], activo: true },
]
const index = buildCatalogIndex(catalogo)

function pedido(over: Record<string, unknown> = {}) {
  return PedidoLegacySchema.parse({
    id: 1,
    codigo_pedido: 'DAP-2612-0001',
    producto_slug: 'taza-rapunzel-palo-rosa-sin-plato',
    producto_nombre: 'Taza Rapunzel Palo Rosa (sin plato)',
    cantidad: 1,
    items: [],
    producto_precio: '65.00',
    monto_reserva: '30.00',
    costo_envio: '10.00',
    tipo_entrega: 'provincia',
    fecha_entrega: '2026-12-16T00:00:00.000Z',
    nombre: 'Cliente Prueba',
    dni: '00000000',
    whatsapp: '987 654 321',
    sede_shalom: 'Lima, Miraflores',
    ciudad_destino: null,
    direccion_adicional: null,
    estado_pago: 'parcial',
    monto_pagado: '30.00',
    estado_pedido: 'reservado',
    guia_envio: null,
    empresa_envio: 'Shalom',
    artesano_nombre: null,
    fecha_despacho_courier: null,
    fecha_entrega_final: null,
    voucher_nro_operacion: null,
    voucher_monto_detectado: null,
    voucher_entidad_detectada: null,
    voucher_verificacion_ia: 'pendiente',
    tiene_comprobante: true,
    pagos_adicionales_count: 0,
    origen: 'formulario',
    notas: null,
    created_at: '2026-11-20T03:30:00.000Z',
    updated_at: '2026-11-20T03:30:00.000Z',
    ...over,
  })
}

describe('dinero', () => {
  it('convierte montos de PostgreSQL a céntimos sin errores de coma flotante', () => {
    expect(toCents('69.90')).toBe(6990)
    expect(toCents('0.10') + toCents('0.20')).toBe(30)
    expect(toCents(null)).toBe(0)
    expect(toCents('abc')).toBe(0)
  })

  it('el flete de provincia es pago en destino: el saldo es solo productos − pagado', () => {
    // Pedido antiguo con S/ 10 de envío registrado pero no cobrado (reserva S/ 30).
    expect(calcularTotales(pedido())).toMatchObject({
      productosCents: 6500,
      totalCents: 6500,
      pagadoCents: 3000,
      saldoCents: 3500,
      flete: 'destino',
      envioCobradoCents: 0,
    })
  })

  it('reconoce el envío que sí se cobró (checkout del 15 al 17-dic)', () => {
    const t = calcularTotales(pedido({ producto_precio: '128.00', monto_reserva: '138.00', monto_pagado: '138.00', estado_pago: 'completo' }))
    expect(t).toMatchObject({ saldoCents: 0, flete: 'cobrado', envioCobradoCents: 1000 })
  })

  it('el recojo en taller es gratis', () => {
    expect(calcularTotales(pedido({ tipo_entrega: 'recojo_local', costo_envio: '0.00' })).flete).toBe('gratis')
  })

  it('un pedido cancelado no tiene saldo por cobrar', () => {
    expect(calcularTotales(pedido({ estado_pedido: 'cancelado' })).saldoCents).toBe(0)
  })
})

describe('alertas de cobranza', () => {
  it('detecta el caso DAP-1226-0108: pagado S/ 0 con reserva de S/ 60', () => {
    const p = pedido({ producto_precio: '139.80', monto_reserva: '60.00', monto_pagado: '0.00', estado_pago: 'parcial' })
    expect(alertaCobranza(p, calcularTotales(p))).toMatch(/menor que el pago inicial/)
  })

  it('no alerta en un pedido sano ni en uno cancelado', () => {
    expect(alertaCobranza(pedido(), calcularTotales(pedido()))).toBeNull()
    const c = pedido({ monto_pagado: '0.00', estado_pedido: 'cancelado' })
    expect(alertaCobranza(c, calcularTotales(c))).toBeNull()
  })

  it('pagado 100% con saldo pendiente', () => {
    const p = pedido({ estado_pago: 'completo' })
    expect(alertaCobranza(p, calcularTotales(p))).toMatch(/saldo/)
  })
})

describe('fechas', () => {
  it('una columna DATE no se desplaza al día anterior aunque el legacy corra en UTC', () => {
    expect(dateOnly('2026-12-16T00:00:00.000Z')).toBe('2026-12-16')
    expect(dateOnly('2026-12-16T05:00:00.000Z')).toBe('2026-12-16')
    expect(dateOnly(null)).toBeNull()
  })

  it('despacho y entrega son columnas DATE: se muestran sin hora ni desfase', () => {
    const v = toPedidoView(pedido({ estado_pedido: 'enviado', fecha_despacho_courier: '2026-12-23T00:00:00.000Z' }), index)
    expect(v.fechaDespacho).toBe('2026-12-23')
  })

  it('la fecha de compra se calcula en hora de Lima', () => {
    // 03:30 UTC del 20/11 = 22:30 del 19/11 en Lima
    expect(limaYmd('2026-11-20T03:30:00.000Z')).toBe('2026-11-19')
  })
})

describe('nombres actuales del catálogo', () => {
  it('muestra el nombre actual y conserva el vendido (pedido antiguo sin items, por slug)', () => {
    const [linea] = toPedidoView(pedido(), index).lineas
    expect(linea.nombre).toBe('Taza Rapunzel Borgoña sin Líneas')
    expect(linea.nombreOriginal).toBe('Taza Rapunzel Palo Rosa (sin plato)')
    expect(linea.productoId).toBe(10)
    expect(linea.subtotalCents).toBe(6500)
  })

  it('prioriza el SKU sobre el slug', () => {
    const p = pedido({ items: [{ sku: '10224', slug: 'slug-viejo-inexistente', nombre: 'Palo Rosa', precio: 65, cantidad: 2 }] })
    const [linea] = toPedidoView(p, index).lineas
    expect(linea.nombre).toBe('Taza Rapunzel Borgoña sin Líneas')
    expect(linea.cantidad).toBe(2)
    expect(linea.subtotalCents).toBe(13000)
  })

  it('si el producto ya no existe, muestra el nombre vendido y lo marca', () => {
    const p = pedido({ items: [{ sku: '', slug: 'producto-borrado', nombre: 'Taza descontinuada', precio: 50 }] })
    const [linea] = toPedidoView(p, index).lineas
    expect(linea).toMatchObject({ nombre: 'Taza descontinuada', nombreOriginal: null, huerfano: true })
  })

  it('sin cambio de nombre no marca nombre original', () => {
    const p = pedido({ items: [{ sku: '10233', slug: 'taza-van-gogh', nombre: 'Taza Van Gogh', precio: 69 }] })
    expect(toPedidoView(p, index).conNombresActualizados).toBe(false)
  })
})

describe('búsqueda y filtros', () => {
  const view = toPedidoView(pedido(), index)

  it('encuentra por nombre actual, nombre vendido, sin tildes, código y teléfono', () => {
    expect(coincideBusqueda(view, 'borgona')).toBe(true)
    expect(coincideBusqueda(view, 'Palo Rosa')).toBe(true)
    expect(coincideBusqueda(view, 'dap-2612')).toBe(true)
    expect(coincideBusqueda(view, '987654')).toBe(true)
    expect(coincideBusqueda(view, 'inexistente')).toBe(false)
  })

  it('separa activos de archivados', () => {
    const enviado = toPedidoView(pedido({ id: 2, estado_pedido: 'enviado' }), index)
    const base = { q: '', conSaldo: false, orden: 'recientes' as const }
    expect(filtrarYOrdenar([view, enviado], { ...base, vista: 'activos' }).map((p) => p.id)).toEqual([1])
    expect(filtrarYOrdenar([view, enviado], { ...base, vista: 'archivados' }).map((p) => p.id)).toEqual([2])
  })

  it('pagina y corrige páginas fuera de rango', () => {
    const p = paginar(Array.from({ length: 60 }, (_, i) => i), 9, 25)
    expect(p).toMatchObject({ page: 3, pageCount: 3, from: 51, to: 60, total: 60 })
  })

  it('resume ventas, cobrado y por cobrar sin contar cancelados', () => {
    const cancelado = toPedidoView(pedido({ id: 3, estado_pedido: 'cancelado' }), index)
    expect(resumir([view, cancelado])).toMatchObject({ pedidos: 1, ventasCents: 6500, cobradoCents: 3000, porCobrarCents: 3500 })
  })
})

describe('filtros en la URL', () => {
  it('ignora valores manipulados y usa los valores por defecto', () => {
    expect(parseFiltros({ estado: 'DROP TABLE', page: '-4', vista: 'x', q: ['uno', 'dos'] })).toMatchObject({
      estado: undefined,
      page: 1,
      vista: 'activos',
      q: 'uno',
    })
  })

  it('serializa solo lo que no es por defecto', () => {
    expect(filtrosToQuery(parseFiltros({ pago: 'parcial', saldo: '1', page: '1' }))).toBe('?pago=parcial&saldo=1')
  })
})
