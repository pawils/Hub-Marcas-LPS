import { describe, expect, it } from 'vitest'
import { estadoStock, filtrarInventario, precioVigenteCents, resumirInventario, resumirKardex, toItem } from './domain'
import { parseFiltrosInventario } from './filters'
import { MovimientoSchema, ProductoInventarioSchema } from './schema'

function prod(over: Record<string, unknown> = {}) {
  return ProductoInventarioSchema.parse({
    id: 1,
    slug: 'taza-van-gogh',
    nombre: 'Taza Van Gogh',
    sku: '10233',
    ean: '7752601002336',
    precio: '69.00',
    precio_oferta: null,
    costo_artesano: '30.00',
    stock_actual: 5,
    stock_minimo: 2,
    politica_sin_stock: 'compra_directa',
    vender_sin_stock: false,
    fecha_entrega_estimada: null,
    linea: 'Vajilla Artesanal',
    sublinea: null,
    coleccion: 'Van Gogh',
    ubicacion_almacen: 'Almacén Principal Trujillo',
    unidad_medida: 'unidad',
    ultimo_conteo_at: null,
    imagenes: ['/img/vg.jpg'],
    activo: true,
    ...over,
  })
}

describe('estado de stock', () => {
  it('clasifica disponible, bajo mínimo, agotado, preventa e inactivo', () => {
    expect(estadoStock(prod())).toBe('ok')
    expect(estadoStock(prod({ stock_actual: 2 }))).toBe('bajo')
    expect(estadoStock(prod({ stock_actual: 0 }))).toBe('agotado')
    expect(estadoStock(prod({ stock_actual: 0, vender_sin_stock: true }))).toBe('preventa')
    expect(estadoStock(prod({ activo: false }))).toBe('inactivo')
  })

  it('sin mínimo configurado usa 1 (igual que el legacy)', () => {
    expect(estadoStock(prod({ stock_actual: 1, stock_minimo: null }))).toBe('bajo')
  })
})

describe('valorización', () => {
  it('la oferta solo cuenta si es menor al precio', () => {
    expect(precioVigenteCents(prod({ precio_oferta: '59.00' }))).toBe(5900)
    expect(precioVigenteCents(prod({ precio_oferta: '79.00' }))).toBe(6900)
    expect(precioVigenteCents(prod({ precio_oferta: '0' }))).toBe(6900)
  })

  it('calcula margen y valores; sin costo no inventa valor a costo', () => {
    expect(toItem(prod())).toMatchObject({ margenPct: 57, valorCostoCents: 15000, valorVentaCents: 34500 })
    expect(toItem(prod({ costo_artesano: null }))).toMatchObject({ margenPct: null, valorCostoCents: null })
  })

  it('el resumen cuenta SKUs sin costo y excluye inactivos', () => {
    const items = [prod(), prod({ id: 2, costo_artesano: '0' }), prod({ id: 3, activo: false }), prod({ id: 4, stock_actual: 0 })].map(toItem)
    expect(resumirInventario(items)).toMatchObject({ skusActivos: 3, unidades: 10, sinCosto: 1, agotados: 1, valorCostoCents: 15000 })
  })
})

describe('filtros', () => {
  const items = [prod(), prod({ id: 2, nombre: 'Taza Rapunzel Borgoña', sku: '10224', stock_actual: 0 }), prod({ id: 3, nombre: 'Maceta', activo: false })].map(toItem)

  it('busca sin tildes por nombre o SKU y oculta inactivos por defecto', () => {
    const f = parseFiltrosInventario({ q: 'borgona' })
    expect(filtrarInventario(items, f).map((i) => i.id)).toEqual([2])
    expect(filtrarInventario(items, parseFiltrosInventario({ q: '10233' })).map((i) => i.id)).toEqual([1])
    expect(filtrarInventario(items, parseFiltrosInventario({})).map((i) => i.id)).not.toContain(3)
  })

  it('ordena por menor stock', () => {
    expect(filtrarInventario(items, parseFiltrosInventario({ orden: 'stock' }))[0].id).toBe(2)
  })
})

describe('kardex', () => {
  it('totaliza entradas, ventas y mermas', () => {
    const k = [
      { id: 1, tipo_movimiento: 'entrada_mercaderia', delta: 10, created_at: '2026-12-01T00:00:00Z' },
      { id: 2, tipo_movimiento: 'salida_venta', delta: -3, created_at: '2026-12-02T00:00:00Z' },
      { id: 3, tipo_movimiento: 'ajuste_merma', delta: -1, created_at: '2026-12-03T00:00:00Z' },
      { id: 4, tipo_movimiento: 'conteo_fisico', delta: 2, created_at: '2026-12-04T00:00:00Z' },
    ].map((m) => MovimientoSchema.parse(m))
    expect(resumirKardex(k)).toEqual({ entradas: 10, ventas: 3, mermas: 1 })
  })
})
