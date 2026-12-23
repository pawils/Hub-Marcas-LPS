import { describe, expect, it } from 'vitest'
import { completitud, faltantes, filtrarPim, resumirPim, toItemPim, valoresFicha } from './domain'
import { parseFiltrosPim } from './filters'
import { FichaInput, ProductoPimSchema, textoPlano } from './schema'

function prod(over: Record<string, unknown> = {}) {
  return ProductoPimSchema.parse({
    id: 1,
    slug: 'taza-van-gogh',
    nombre: 'Taza Van Gogh',
    sku: '10233',
    precio: '69.00',
    precio_oferta: null,
    costo_artesano: '30.00',
    stock_actual: 5,
    linea: 'Vajilla Artesanal',
    coleccion: 'Van Gogh',
    imagenes: ['/api/negocios/artesanitas/productos/1/foto/0?v=1'],
    descripcion: 'Taza de cerámica pintada a mano con la noche estrellada, ideal para regalar.',
    caracteristicas: 'Apta para microondas',
    tamano_dimensiones: '350 ml',
    activo: true,
    ...over,
  })
}

const ficha = (over: Record<string, string> = {}) => ({ nombre: 'Taza Rapunzel', precio: '59', activo: 'on', stock_minimo: '1', ...over })

describe('validación de ficha', () => {
  it('acepta una ficha mínima y normaliza vacíos', () => {
    const r = FichaInput.parse(ficha())
    expect(r).toMatchObject({ nombre: 'Taza Rapunzel', precio: 59, precio_oferta: null, costo_artesano: null, activo: true, vender_sin_stock: false })
  })

  it('quita HTML y caracteres de control (texto plano)', () => {
    expect(textoPlano('<b>Taza</b> <img src=x onerror=alert(1)>linda\u0007')).toBe('Taza linda')
    expect(FichaInput.parse(ficha({ descripcion: '<script>alert(1)</script>Hermosa' })).descripcion).toBe('alert(1)Hermosa')
  })

  it('la oferta debe ser menor al precio', () => {
    const r = FichaInput.safeParse(ficha({ precio_oferta: '59' }))
    expect(r.success).toBe(false)
    expect(r.error?.issues[0]).toMatchObject({ path: ['precio_oferta'] })
  })

  it('preventa exige fecha estimada', () => {
    expect(FichaInput.safeParse(ficha({ vender_sin_stock: 'on' })).success).toBe(false)
    expect(FichaInput.safeParse(ficha({ vender_sin_stock: 'on', fecha_entrega_estimada: '2027-01-15' })).success).toBe(true)
  })

  it('rechaza precio 0, negativos y nombres cortos', () => {
    expect(FichaInput.safeParse(ficha({ precio: '0' })).success).toBe(false)
    expect(FichaInput.safeParse(ficha({ costo_artesano: '-1' })).success).toBe(false)
    expect(FichaInput.safeParse(ficha({ nombre: '<b></b>a' })).success).toBe(false)
  })

  it('sin casilla "activo" el producto queda oculto', () => {
    const sinActivo: Record<string, string> = ficha()
    delete sinActivo.activo
    expect(FichaInput.parse(sinActivo).activo).toBe(false)
  })
})

describe('calidad de ficha', () => {
  it('una ficha completa es 100%', () => {
    expect(faltantes(prod())).toEqual([])
    expect(completitud(prod())).toBe(100)
  })

  it('el logo de relleno no cuenta como foto; costo 0 cuenta como faltante', () => {
    const p = prod({ imagenes: ['/imagenes/Artesanitas/logo_artesanitas.peru.jpg'], costo_artesano: '0', descripcion: 'Corta' })
    expect(faltantes(p)).toEqual(['foto', 'descripcion', 'costo'])
    expect(completitud(p)).toBe(50)
  })

  it('resume solo productos publicados', () => {
    const items = [prod(), prod({ id: 2, costo_artesano: null }), prod({ id: 3, activo: false, imagenes: [] })].map(toItemPim)
    expect(resumirPim(items)).toMatchObject({ activos: 2, inactivos: 1, sinCosto: 1, sinFoto: 0, completos: 1 })
  })

  it('filtra por calidad y ordena por menos completa', () => {
    const items = [prod(), prod({ id: 2, nombre: 'Maceta', costo_artesano: null })].map(toItemPim)
    expect(filtrarPim(items, parseFiltrosPim({ calidad: 'costo' })).map((i) => i.id)).toEqual([2])
    expect(filtrarPim(items, parseFiltrosPim({ orden: 'completitud' }))[0].id).toBe(2)
  })
})

describe('valores del formulario', () => {
  it('formatea montos y la fecha DATE sin zona horaria', () => {
    const v = valoresFicha(prod({ precio_oferta: '0', vender_sin_stock: true, fecha_entrega_estimada: '2027-01-15' }))
    expect(v).toMatchObject({ precio: '69.00', precio_oferta: '', costo_artesano: '30.00', vender_sin_stock: true, fecha_entrega_estimada: '2027-01-15' })
  })
})
