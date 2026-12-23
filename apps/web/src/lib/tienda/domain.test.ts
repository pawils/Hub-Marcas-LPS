import { describe, expect, it } from 'vitest'
import { categoria, facetas, filtrarCatalogo, limpiarNombre, LOGO, maxCantidad, relacionados, reservaCents, toProductoTienda } from './domain'
import { parseFiltrosCatalogo, catalogoHref } from './filters'
import { ProductoPublicoSchema, ProductosPublicosSchema } from './schema'

const crudo = (o: Record<string, unknown> = {}) =>
  ProductoPublicoSchema.parse({
    id: 1, slug: 'taza-van-gogh', nombre: 'Taza Van Gogh', precio: '69.00', precio_oferta: null, stock_actual: 5, vender_sin_stock: false,
    politica_sin_stock: 'agotado', coleccion: 'Colección Van Gogh', imagenes: ['/imagenes/a.jpeg'], created_at: '2026-11-01T00:00:00Z', ...o,
  })

describe('producto de tienda', () => {
  it('oferta vigente solo si es menor al precio', () => {
    expect(toProductoTienda(crudo({ precio_oferta: '59.00', etiqueta_promo: 'Navidad' }))).toMatchObject({ precioCents: 5900, precioRegularCents: 6900, etiquetaPromo: 'Navidad' })
    expect(toProductoTienda(crudo({ precio_oferta: '79.00' }))).toMatchObject({ precioCents: 6900, precioRegularCents: null })
  })
  it('preventa = se vende sin stock Y el servidor acepta reservarla (es_preventa)', () => {
    expect(toProductoTienda(crudo({ stock_actual: 0, vender_sin_stock: true, es_preventa: true }))).toMatchObject({ preventa: true, aPedido: false, agotado: false })
    // Con stock y fuera de la lista de preventa del servidor: se cobra completo (caso Taza Feliz Navidad)
    expect(toProductoTienda(crudo({ stock_actual: 2, vender_sin_stock: true, politica_sin_stock: 'preventa', es_preventa: false }))).toMatchObject({ preventa: false, agotado: false })
    // Sin stock, vendible, pero el servidor no acepta reserva: a pedido, pago completo
    expect(toProductoTienda(crudo({ stock_actual: 0, politica_sin_stock: 'preventa', es_preventa: false }))).toMatchObject({ preventa: false, aPedido: true, agotado: false })
    expect(toProductoTienda(crudo({ stock_actual: 0 }))).toMatchObject({ preventa: false, aPedido: false, agotado: true })
  })
  it('sin es_preventa (legacy antiguo) solo asume preventa si no hay stock', () => {
    expect(toProductoTienda(crudo({ stock_actual: 3, vender_sin_stock: true })).preventa).toBe(false)
    expect(toProductoTienda(crudo({ stock_actual: 0, vender_sin_stock: true })).preventa).toBe(true)
  })
  it('no muestra fechas de entrega ya pasadas', () => {
    expect(toProductoTienda(crudo({ fecha_entrega_estimada: '2026-12-16' }), '2026-12-23').fechaEntrega).toBeNull()
    expect(toProductoTienda(crudo({ fecha_entrega_estimada: '2027-01-10' }), '2026-12-23').fechaEntrega).toBe('2027-01-10')
  })
  it('reserva opcional de S/ 30 y tope de cantidad por stock', () => {
    expect(reservaCents({ preventa: true, precioCents: 6900 })).toBe(3000)
    expect(reservaCents({ preventa: true, precioCents: 2500 })).toBe(2500)
    expect(reservaCents({ preventa: false, precioCents: 6900 })).toBe(6900)
    expect(maxCantidad({ preventa: false, aPedido: false, stock: 3 })).toBe(3)
    expect(maxCantidad({ preventa: true, aPedido: false, stock: 0 })).toBe(50)
  })
  it('descarta el logo y rutas externas como foto; usa el logo solo como respaldo', () => {
    const p = toProductoTienda(crudo({ imagenes: [LOGO, '//evil.example/x.jpg', 'https://x/y.jpg'] }))
    expect(p).toMatchObject({ imagenes: [LOGO], conFoto: false })
  })
  it('limpia emojis del nombre y clasifica como el catálogo legacy', () => {
    expect(limpiarNombre('1.🏺🌸 Taza  Rapunzel ✨')).toBe('1. Taza Rapunzel')
    expect(categoria('taza-rapunzel-morada-plato', 'Taza con plato', null)).toBe('sets')
    expect(categoria('taza-rapunzel-morada-sin-plato', 'Taza sin plato', null)).toBe('tazas')
    expect(categoria('azucarera-van-gogh', 'Azucarera', null)).toBe('teteras')
    expect(categoria('gatos-para-pintar', 'Gatos para pintar', null)).toBe('decoracion')
  })
  it('un producto mal formado no tumba la lista', () => {
    const r = ProductosPublicosSchema.parse({ success: true, productos: [{ id: 'x' }, { id: 2, slug: 's', nombre: 'n', imagenes: [] }] })
    expect(r.productos.map((p) => p.id)).toEqual([2])
  })
})

describe('catálogo', () => {
  const ps = [
    toProductoTienda(crudo({ id: 1, slug: 'a', nombre: 'Taza Ñandú', precio: '45', stock_actual: 2, created_at: '2026-01-01' })),
    toProductoTienda(crudo({ id: 2, slug: 'b', nombre: 'Taza Navidad', precio: '65', stock_actual: 0, vender_sin_stock: true, coleccion: 'Colección Navidad 2026', created_at: '2026-03-01' })),
    toProductoTienda(crudo({ id: 3, slug: 'c', nombre: 'Plato hondo', precio: '80', stock_actual: 0, created_at: '2026-04-01' })),
    toProductoTienda(crudo({ id: 4, slug: 'd', nombre: 'Taza sin foto', precio: '55', imagenes: [], created_at: '2026-05-01' })),
  ]
  it('recomendados: agotados al final, con foto antes que sin foto', () => {
    expect(filtrarCatalogo(ps, {}).map((p) => p.id)).toEqual([2, 1, 4, 3])
  })
  it('búsqueda sin tildes, disponibilidad y precio', () => {
    expect(filtrarCatalogo(ps, { q: 'nandu' }).map((p) => p.id)).toEqual([1])
    expect(filtrarCatalogo(ps, { entrega: 'preventa' }).map((p) => p.id)).toEqual([2])
    expect(filtrarCatalogo(ps, { entrega: 'stock' }).map((p) => p.id).sort()).toEqual([1, 4])
    expect(filtrarCatalogo(ps, { precio: '50-70', orden: 'precio-asc' }).map((p) => p.id)).toEqual([4, 2])
  })
  it('facetas cuentan respetando los otros filtros', () => {
    const fx = facetas(ps, { categoria: 'tazas' })
    expect(fx.categorias.get('tazas')).toBe(3)
    expect(fx.categorias.get('platos')).toBe(1)
    expect(fx.entrega.get('stock')).toBe(2)
  })
  it('relacionados: misma colección primero y nunca agotados', () => {
    expect(relacionados(ps, ps[0]).map((p) => p.id)).not.toContain(3)
  })
  it('filtros desde la URL: valores inválidos se ignoran', () => {
    expect(parseFiltrosCatalogo({ categoria: 'x', precio: 'hasta-50', q: ' taza ', orden: 'precio-desc' })).toEqual({ q: 'taza', categoria: undefined, coleccion: undefined, entrega: undefined, precio: 'hasta-50', orden: 'precio-desc' })
    expect(catalogoHref({ categoria: 'tazas', orden: 'recomendados' })).toBe('/?categoria=tazas#catalogo')
  })
})
