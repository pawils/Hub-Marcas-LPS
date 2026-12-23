import 'server-only'
import type { AuthContext } from '@/lib/auth/dal'
import { listPedidos } from '@/lib/pedidos/api'
import { limaYmd } from '@/lib/pedidos/domain'
import { listProductosPim } from '@/lib/pim/api'
import { agrupar, expandirVentas, indexarProductos, porProducto, rangos, rangoSerie, resumir, serieMensual, type Periodo } from './domain'

/** BI del período: solo lecturas sin efectos (pedidos y catálogo). */
export async function cargarBi(auth: AuthContext, periodo: Periodo, agruparPor: 'linea' | 'coleccion') {
  const [pedidos, productos] = await Promise.all([listPedidos(auth, {}), listProductosPim(auth)])
  const hoy = limaYmd(new Date())
  const { actual, anterior } = rangos(periodo, hoy)
  const catalogo = indexarProductos(productos)
  const ventas = expandirVentas(pedidos, catalogo, actual)
  const previas = anterior ? expandirVentas(pedidos, catalogo, anterior) : null
  const vendidos = porProducto(ventas)
  const sinCosto = vendidos.filter((p) => p.sinCosto)
  return {
    hoy,
    rango: actual,
    anterior,
    resumen: resumir(pedidos, ventas, previas, actual),
    // El gráfico puede abarcar más meses que el período (contexto), así que usa su propio rango.
    serie: serieMensual(expandirVentas(pedidos, catalogo, rangoSerie(actual)), rangoSerie(actual), hoy),
    serieEnCurso: (actual.hasta ?? hoy).slice(0, 7) === hoy.slice(0, 7),
    grupos: agrupar(ventas, agruparPor),
    productos: vendidos,
    sinCosto: { productos: sinCosto.length, ventasCents: sinCosto.reduce((n, p) => n + p.ventasCents, 0) },
  }
}
