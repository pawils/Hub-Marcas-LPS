import type { Metadata } from 'next'
import { Suspense } from 'react'
import { requireAuth } from '@/lib/auth/dal'
import { filtrarYOrdenar, formatFechaHora, formatSoles, formatYmd, paginar, resumir } from '@/lib/pedidos/domain'
import { filtrosToQuery, PAGE_SIZE, parseFiltros, type Filtros, type SearchParams } from '@/lib/pedidos/filters'
import { listPedidos } from '@/lib/pedidos/api'
import { ModuleHeader } from '../../_components/module-header'
import { EmptyState, Pagination, StatCard } from '../../_components/ui'
import { FiltrosBar } from './_components/filtros-bar'
import { PedidosTabla, type PedidoRow } from './_components/pedidos-tabla'

export const metadata: Metadata = { title: 'Pedidos & Reservas' }

export default async function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  // Cada página valida la sesión: el layout se renderiza en paralelo y no protege a la página.
  await requireAuth()
  const filtros = parseFiltros(await searchParams)

  return (
    <>
      <ModuleHeader title="Pedidos & Reservas" description="Ventas, reservas de S/ 30, saldos por cobrar y despachos." />
      <FiltrosBar filtros={filtros} />
      {/* La key reinicia el Suspense al cambiar filtros: se muestra el esqueleto mientras carga. */}
      <Suspense key={filtrosToQuery(filtros)} fallback={<ResultadosSkeleton />}>
        <Resultados filtros={filtros} />
      </Suspense>
    </>
  )
}

async function Resultados({ filtros }: { filtros: Filtros }) {
  const auth = await requireAuth()
  const todos = await listPedidos(auth, filtros)
  const filtrados = filtrarYOrdenar(todos, { q: filtros.q, vista: filtros.vista, conSaldo: filtros.saldo, orden: filtros.orden })
  const resumen = resumir(filtrados)
  const pagina = paginar(filtrados, filtros.page, PAGE_SIZE)

  // Solo los campos que la tabla muestra viajan al navegador (sin DNI ni dirección).
  const rows: PedidoRow[] = pagina.items.map((p) => ({
    id: p.id,
    codigo: p.codigo,
    fechaCompra: formatFechaHora(p.fechaCompra),
    cliente: p.cliente.nombre,
    whatsapp: p.cliente.whatsapp,
    productos: p.lineas.map((l) => ({ key: l.key, nombre: l.nombre, nombreOriginal: l.nombreOriginal, cantidad: l.cantidad })),
    unidades: p.unidades,
    total: formatSoles(p.totales.totalCents),
    pagado: formatSoles(p.totales.pagadoCents),
    saldo: p.totales.saldoCents > 0 ? formatSoles(p.totales.saldoCents) : null,
    alertaCobranza: p.alertaCobranza,
    estado: p.estado,
    estadoPago: p.estadoPago,
    voucher: p.voucher.estado,
    entrega: p.entrega.tipo,
    destino: p.entrega.tipo === 'provincia' ? p.entrega.sede ?? p.entrega.ciudad : null,
    // Igual que el legacy: las fechas solo cuentan si el estado las respalda.
    seguimiento: p.fechaEntregado && (p.estado === 'entregado' || p.estado === 'post_venta')
      ? `Entregado ${formatYmd(p.fechaEntregado)}`
      : p.fechaDespacho && p.archivado && p.estado !== 'cancelado'
        ? `Despachado ${formatYmd(p.fechaDespacho)}`
        : p.fechaComprometida && !p.archivado
          ? `Compromiso ${formatYmd(p.fechaComprometida)}`
          : null,
  }))

  return (
    <div className="flex flex-col gap-4">
      <section aria-label="Resumen" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Pedidos" value={String(resumen.pedidos)} hint="Sin cancelados, según filtros" />
        <StatCard label="Ventas" value={formatSoles(resumen.ventasCents)} hint="Productos (flete en destino)" tone="primary" />
        <StatCard label="Por cobrar" value={formatSoles(resumen.porCobrarCents)} hint={`${resumen.conSaldo} con saldo pendiente`} tone={resumen.porCobrarCents > 0 ? 'warning' : 'success'} />
        <StatCard
          label="Alertas"
          value={String(resumen.alertasVoucher + resumen.alertasCobranza)}
          hint={`${resumen.alertasVoucher} de voucher · ${resumen.alertasCobranza} de cobranza`}
          tone={resumen.alertasVoucher + resumen.alertasCobranza > 0 ? 'error' : 'neutral'}
        />
      </section>

      {/* La tabla se mantiene montada aunque quede vacía, para no perder el mensaje de la acción en lote. */}
      <PedidosTabla rows={rows}>
        <EmptyState title="No hay pedidos con estos filtros">Prueba con otra búsqueda o cambia la vista a “Todos”.</EmptyState>
      </PedidosTabla>

      <Pagination
        page={pagina.page}
        pageCount={pagina.pageCount}
        from={pagina.from}
        to={pagina.to}
        total={pagina.total}
        hrefFor={(page) => `/admin/pedidos${filtrosToQuery({ ...filtros, page })}`}
      />
    </div>
  )
}

function ResultadosSkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-4" aria-busy="true" aria-label="Cargando pedidos">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-24 rounded-md bg-surface-container" />
        ))}
      </div>
      <div className="h-96 rounded-md bg-surface-container" />
    </div>
  )
}
