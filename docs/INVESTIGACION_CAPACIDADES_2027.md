# Investigación: capacidades de un ERP + E-commerce PRO (Perú, 2026–2027)

> Fecha: 2026-12-23 · Rama `pro-2027` · Complementa `ARQUITECTURA_PRO_2027.md`
> Objetivo doble: (1) operar Artesanitas a nivel profesional y (2) que el ERP se pueda **vender a otras empresas** (SaaS multiempresa).

**Leyenda:**
- **Hoy:** ✅ existe · 🟡 existe parcial · ❌ no existe
- **Prioridad:**
  - **P0**: base del lanzamiento de la nueva plataforma
  - **P1**: 3 a 6 meses
  - **P2**: escala SaaS o más adelante

---

## 0. Plataforma SaaS multiempresa (requisito para vender el ERP)

| Capacidad | Hoy | Prioridad | Nota |
|---|---|---|---|
| Empresas (tenants) aisladas | 🟡 `negocio_id` en tablas | P0 | Reforzar con **Row Level Security** de PostgreSQL: una empresa nunca ve datos de otra, ni por error de código |
| Configuración por empresa (prefijo de documentos, series, IGV, moneda, horarios, couriers) | 🟡 `brand.config.json` | P0 | Pasar a BD y editar desde el ERP |
| Usuarios, roles y permisos granulares (RBAC) | 🟡 admin y superadmin | P0 | owner, admin, vendedor, almacén, finanzas, solo lectura |
| Auditoría (quién, qué, cuándo, antes/después) | ❌ | P0 | |
| 2FA para administradores | ❌ | P1 | TOTP (app autenticadora) |
| Onboarding de una empresa nueva (wizard + datos de ejemplo) | ❌ | P2 | |
| Planes, límites y cobro de la suscripción del SaaS | ❌ | P2 | |
| Dominio propio por empresa (`tienda.cliente.pe`) | 🟡 subdominio | P2 | |
| API pública documentada (OpenAPI) + webhooks salientes | ❌ | P2 | Para integrar con contadores, ERPs y marketplaces |
| Importación y exportación masiva (Excel/CSV) | 🟡 exportes | P1 | Importar catálogo, clientes y stock inicial |
| Backups y restauración por empresa | ❌ | P2 | |

## 1. Catálogo / PIM

| Capacidad | Hoy | Prioridad | Nota |
|---|---|---|---|
| Fuente única de verdad del catálogo | ❌ (4 fuentes) | P0 | |
| **Variantes** (color, líneas, con/sin plato) agrupadas en un producto | ❌ | P0 | Rapunzel tiene más de 10 SKU que hoy son productos sueltos |
| Categorías y colecciones jerárquicas | 🟡 línea/sublínea/colección | P0 | |
| **Kits / bundles** (taza + plato) | ❌ | P1 | Descuenta el stock de cada componente |
| **Productos personalizables** (nombre, logo, mensaje) con campos que llena el cliente | ❌ | P1 | Clave para "tacitas con propósito" y pedidos corporativos |
| Preventa con fecha **y cupo máximo** | 🟡 fecha sin cupo | P0 | Evita vender más de lo que el taller puede producir |
| Peso y dimensiones (para calcular envío) | ❌ | P1 | |
| Afectación de IGV por producto (gravado/exonerado) | ❌ | P1 | Necesario para facturación electrónica |
| Estados: borrador, activo, archivado | 🟡 activo | P0 | |
| Campos SEO + datos estructurados (schema.org/Product) | ❌ | P0 | Rich results en Google |
| **Feed de catálogo para Meta** (Instagram/Facebook Shops, anuncios dinámicos) | ❌ | P1 | Muy alineado con el canal de redes |
| Descripciones con IA | ✅ | — | |

## 2. E-commerce (tienda)

| Capacidad | Hoy | Prioridad | Nota |
|---|---|---|---|
| Catálogo, ficha, carrito, checkout | ✅ | P0 (rehacer en Next) | |
| Reserva de S/ 30 vs pago 100% | ✅ | P0 | |
| Envío por zona (Trujillo / provincia Shalom) | ✅ fijo S/ 10 | P1 | Tarifas por zona o peso |
| **Cupones y promociones** (%, monto, envío gratis, 2x1, por colección) | ❌ | P0 | Hoy solo existe `precio_oferta` |
| Cuenta de cliente sin contraseña (OTP por WhatsApp o email) + "Mis pedidos" | ❌ | P1 | |
| Rastreo de pedido | ✅ | P0 | |
| **Recuperación de carritos abandonados** (WhatsApp/email) | ❌ | P1 | Suele recuperar entre 5 y 15% de los carritos |
| Reseñas verificadas (solo de compradores) | ❌ | P1 | Prueba social; solo reseñas reales |
| Lista de deseos | ❌ | P2 | |
| Buscador con tolerancia a errores de tipeo | 🟡 | P1 | |
| Elegir boleta o factura (con RUC) en el checkout | ❌ | P0 si hay facturación electrónica | |
| Sitemap, canonical, 301, Open Graph | 🟡 canonical/301 | P0 | |
| Banner de consentimiento de cookies (Ley 29733) | ❌ | P0 | Antes de cargar el píxel |
| Libro de Reclamaciones virtual | ✅ | — | |
| Páginas legales (términos, privacidad, cambios y devoluciones) | 🟡 | P0 | |
| Rendimiento (LCP < 2 s en 4G, imágenes WebP/AVIF) | ❌ | P0 | La mayoría entra desde el navegador de Instagram/TikTok |

## 3. Ventas multicanal / OMS

| Capacidad | Hoy | Prioridad | Nota |
|---|---|---|---|
| **Venta asistida** (redes, WhatsApp, presencial) con canal y vendedor | ❌ | P0 | Reemplaza el control manual |
| **Link de pago** que el vendedor envía por WhatsApp o DM (Mercado Pago, con Yape) | ❌ | P0 | Cierra la venta por redes sin pasar por la web |
| Cotizaciones / proformas que se convierten en pedido | ❌ | P1 | Pedidos corporativos y por volumen |
| Estados separados: comercial, pago, producción, despacho | ❌ | P0 | |
| Preventa con saldo pendiente + recordatorio de pago | 🟡 | P0 | |
| Vencimiento de reservas no pagadas (libera stock) | ❌ | P1 | |
| Cancelación con motivo + reembolso | 🟡 | P0 | |
| **Devoluciones / cambios (RMA)** | ❌ | P1 | Código de Protección al Consumidor |
| Comisiones por vendedor | ❌ | P2 | |
| Atribución (UTM, campaña, landing) | ❌ | P0 | |

## 4. Pagos y tesorería

| Capacidad | Hoy | Prioridad | Nota |
|---|---|---|---|
| Mercado Pago (Checkout Pro) | ✅ | — | |
| **Yape dentro del checkout** (celular + OTP vía Mercado Pago Checkout API, o Culqi) | ❌ (hoy voucher manual) | P1 | Yape no tiene API pública directa; se integra por pasarela |
| Pagos parciales y múltiples por pedido | 🟡 | P0 | Tabla `pagos` unificada |
| Verificación de vouchers con IA | ✅ | — | Pasa a segundo plano |
| **Conciliación** (liquidaciones de Mercado Pago, extracto bancario Yape/Plin vs pedidos) | ❌ | P1 | |
| Comisiones de pasarela (venta bruta vs neta) | ❌ | P1 | Margen real |
| **Caja** (apertura y cierre para ventas presenciales y talleres) | ❌ | P1 | |
| Cuentas por cobrar (saldos de preventa, empresas) | 🟡 | P0 | |
| Reembolsos registrados | ❌ | P1 | |

## 5. Inventario / WMS

| Capacidad | Hoy | Prioridad | Nota |
|---|---|---|---|
| Kardex de movimientos (unidades) | ✅ | — | entrada, salida por venta, merma, conteo, recepción de artesano |
| Stock **físico / comprometido / disponible / en producción** | 🟡 | P0 | Pidió exactamente esto para `/admin/inventario` |
| Reserva de stock por pedido (no solo descuento) | ❌ | P0 | |
| Transacción atómica (sin sobreventa) | ❌ | P0 | |
| **Kardex valorizado** (costo promedio ponderado) | ❌ | P1 | Margen real y exigencia de SUNAT según volumen de ingresos |
| Multi-almacén y ubicaciones | 🟡 texto | P2 | |
| Mermas y roturas con motivo | ✅ | — | En cerámica es crítico medirlo |
| Lotes / horneadas | 🟡 | P2 | |
| Conteos cíclicos | ✅ | — | |
| Alertas de stock mínimo | 🟡 | P1 | |
| Escáner y etiquetas EAN | ✅ | — | |

## 6. Producción y compras (artesanos tercerizados)

| Capacidad | Hoy | Prioridad | Nota |
|---|---|---|---|
| Órdenes de trabajo a artesanos + portal con magic link | ✅ | — | |
| QA con checklist | ✅ | — | |
| **Recetas / lista de materiales** (arcilla, esmalte, horno) | ❌ | P2 | Costo estándar por pieza |
| Órdenes de compra de insumos a proveedores | ❌ | P1 | |
| **Cuentas por pagar a artesanos** (lo que se les debe y lo que se les pagó) | 🟡 costo | P1 | |
| Capacidad y planificación (cuántas piezas por semana) | ❌ | P2 | Alimenta el cupo de preventa |

## 7. Logística / Fulfillment (tu pendiente estilo SAP/WMS)

| Capacidad | Hoy | Prioridad | Nota |
|---|---|---|---|
| **Despachos** como documento propio (líneas, bultos, peso, guía, courier) | ❌ | P0 | |
| Despachos parciales | ❌ | P0 | |
| Fechas planificadas vs **reales** (editables) | ❌ | P0 | |
| Picking y packing (lista de preparación imprimible) | ❌ | P1 | |
| Integración con couriers: **Olva** (API privada, previa solicitud comercial) / **Shalom** (manual o API por confirmar) / agregadores (Envíame) | ❌ | P2 | Al inicio basta guía manual + enlace de tracking |
| Notificación al cliente en cada hito (WhatsApp/email) | 🟡 push al admin | P1 | |
| Prueba de entrega (foto/firma) en recojo local | ❌ | P2 | |
| **Guía de remisión electrónica (GRE-Remitente)** | ❌ | Verificar con contador | La RS 000108-2026/SUNAT cambió los sujetos obligados; en venta por internet a consumidor final la boleta sustentaba el traslado (RS 123-2022), hay que confirmar si sigue vigente |

## 8. Finanzas y contabilidad

| Capacidad | Hoy | Prioridad | Nota |
|---|---|---|---|
| **Facturación electrónica** (boleta, factura, notas de crédito/débito) integrada vía **PSE/OSE por API** | ❌ | **P0 / P1 según régimen** | Obligatoria para régimen General, MYPE y RER. Con sistema propio se usa un PSE u OSE (ej. Nubefact y otros) |
| Series y correlativos SUNAT (B001-…, F001-…) | ❌ | Con lo anterior | Distinto del código interno de pedido |
| Registro de Ventas/Compras para **SIRE** (exportación) | ❌ | P1 | SIRE obligatorio por cronograma desde 2026 |
| Gastos y egresos | ❌ | P1 | |
| Estado de resultados por línea, colección y artesano | 🟡 BI | P1 | |
| Flujo de caja (proyectado vs real) | ❌ | P1 | |
| Exportación a software contable (Concar, Siscont, Contasis) o asientos PCGE | ❌ | P2 | Lo usual en SaaS es exportar al contador |
| Presupuestos y metas | ❌ | P2 | |

## 9. CRM y marketing

| Capacidad | Hoy | Prioridad | Nota |
|---|---|---|---|
| **Ficha única de cliente** (todos los canales) | ❌ | P0 | |
| Historial, notas y etiquetas por cliente | ❌ | P0 | |
| Segmentación RFM (recientes, frecuentes, mayor gasto) | ❌ | P1 | |
| **Consentimiento de marketing** registrado (Ley 29733) | ❌ | P0 | Obligatorio antes de enviar campañas |
| Campañas por WhatsApp (plantillas oficiales) y email | ❌ | P1 | En 2026 Meta cobra las plantillas "utility" siempre; facturación en PEN disponible |
| Recordatorios: cumpleaños, recompra, saldo pendiente | ❌ | P1 | |
| Programa de fidelización / referidos | ❌ | P2 | |
| **Bandeja omnicanal** (WhatsApp + DMs de Instagram en un solo lugar) | ❌ | P2 | Hacia allá va la venta por redes |
| Encuesta post-venta / NPS | ❌ | P2 | |
| Meta Pixel + CAPI con deduplicación | ✅ | — | Excluir ventas asistidas |

## 10. Servicios: talleres, eventos y cumpleaños

| Capacidad | Hoy | Prioridad | Nota |
|---|---|---|---|
| Talleres con cupos | ✅ | — | |
| Inscripciones con pago en línea | 🟡 | P1 | |
| **Paquetes de cumpleaños / eventos** con fecha, anticipo y contrato | 🟡 landing | P1 | |
| Calendario de reservas + recordatorios | ❌ | P1 | |
| Asistencia (check-in) | ❌ | P2 | |

## 11. Legal y cumplimiento (Perú)

| Capacidad | Hoy | Prioridad | Nota |
|---|---|---|---|
| Libro de Reclamaciones (plazo de respuesta y exportación) | ✅ | — | |
| Ley 29733 + **Reglamento DS 016-2024-JUS** (vigente desde 29-03-2025): política de privacidad, consentimiento, derechos ARCO, registro del banco de datos ante la ANPD | 🟡 | P0 | El Oficial de Protección de Datos es obligatorio por tamaño de empresa (grandes desde 30-11-2025, medianas desde 30-11-2026) |
| Retención y borrado de datos personales | ❌ | P1 | |
| Términos del SaaS + contrato de encargado de tratamiento | ❌ | P2 | Cuando vendas el ERP |

## 12. BI, analítica e IA

| Capacidad | Hoy | Prioridad | Nota |
|---|---|---|---|
| KPIs por **canal** (web vs redes), ticket promedio, recompra, LTV | 🟡 | P0 | |
| Embudo de conversión web y ROAS por campaña | ❌ | P1 | |
| Tiempo de ciclo: pedido → despacho → entrega | ❌ | P1 | Depende de las fechas reales de despacho |
| Margen real (comisiones, envío, merma) | 🟡 | P1 | |
| Pronóstico de demanda (temporadas: Navidad, Día de la Madre) | ❌ | P2 | |
| Asistente IA dentro del ERP ("¿cuánto vendí por Instagram este mes?") | ❌ | P2 | |

## 13. Notificaciones (transversal)

Un **centro de notificaciones** con plantillas por empresa y evento (pedido creado, pago verificado, despachado, entregado, saldo pendiente, reclamo recibido) por **WhatsApp, email y push**, con registro de envíos. Hoy cada aviso está escrito dentro del código. → **P1**

---

## Conclusión: qué se suma al P0 además de lo ya planificado
1. **Link de pago** para ventas por redes (junto con la venta asistida).
2. **Cupones y promociones.**
3. **Variantes de producto** y **cupo de preventa.**
4. **Stock físico / comprometido / disponible** con reserva por pedido.
5. **Ficha de cliente + consentimiento** (Ley 29733) y **banner de cookies.**
6. **Row Level Security, roles y auditoría** (para vender el ERP).
7. **Facturación electrónica vía PSE**: P0 o P1 según el régimen tributario de cada empresa (por confirmar).

## Fuentes
- Facturación electrónica: [salaris.pe](https://salaris.pe/factura-electronica/), [kom.pe: comprobantes en tienda online](https://kom.pe/comprobantes-electronicos-tienda-online/), [aypdigital.com](https://aypdigital.com/blog/facturacion-electronica-sunat-2026-guia-completa/), [modelo.pe](https://modelo.pe/blog/como-emitir-factura-electronica-2026-paso-a-paso/), [impulsastudio.pe](https://impulsastudio.pe/blog/facturacion-electronica-sunat-integrada)
- GRE: [RS 000108-2026/SUNAT](https://www.sunat.gob.pe/legislacion/superin/2026/000108-2026.pdf), [Deloitte: flash GRE 2026](https://www.deloitte.com/latam/es/services/tax/perspectives/pe-flash-extraordinario-impuestos-indirectos-15junio2026.html), [RS 123-2022/SUNAT](https://www.sunat.gob.pe/legislacion/superin/2022/123-2022.pdf), [Edicom: GRE Perú](https://edicomgroup.com/es/blog/guia-remision-electronica-gre-peru)
- SIRE: [RS 217-2025/SUNAT](https://www.sunat.gob.pe/legislacion/superin/2025/000217-2025.pdf), [RS 075-2026/SUNAT](https://www.sunat.gob.pe/legislacion/superin/2026/000075-2026.pdf), [El Peruano: plazo SIRE](https://www.elperuano.pe/noticia/299237-sunat-extiende-plazo-del-sire-para-empresas-con-ingresos-superiores-a-2300-uit)
- Yape y pasarelas: [Mercado Pago: Yape en Checkout API](https://www.mercadopago.com.pe/developers/es/docs/checkout-api-orders/payment-integration/websites/yape), [Mercado Pago: noticia oct-2026](https://www.mercadopago.com.pe/developers/es/news/2026/10/22/Expand-your-checkout-with-Yape-and-PagoEfectivo-ATM), [Culqi: Yape](https://docs.culqi.com/es/documentacion/pagos-online/cargo-unico/tokens-yape), [OKTO + Yape](https://www.oktopayments.com/es/okto-payments-integracion-yape-peru/)
- Couriers: [kom.pe: Olva y Shalom](https://kom.pe/como-integrar-olva-courier-y-shalom-en-tu-tienda-virtual/), [Envíame](https://enviame.io/en/?p=10186)
- Datos personales: [MINJUS: nuevo reglamento](https://www.gob.pe/institucion/minjus/noticias/1067368-ejecutivo-aprueba-nuevo-reglamento-de-la-ley-de-proteccion-de-datos-personales), [DS 016-2024-JUS](https://www.congreso.gob.pe/Docs/DGP/DIDP/files/ds_016-2024-jus.pdf), [Cuatrecasas](https://www.cuatrecasas.com/es/global/propiedad-intelectual/art/nuevo-reglamento-ley-de-proteccion-datos-personales), [CMS: Oficial de Protección de Datos](https://cms.law/en/per/publication/designacion-del-oficial-de-proteccion-de-datos-obligacion-inicia-el-30-de-noviembre-del-2025)
- WhatsApp Business: [Meta: precios de la plataforma](https://developers.facebook.com/docs/whatsapp/pricing), [Kommo: cambios de precio](https://www.kommo.com/support/messenger-apps/whatsapp-pricing)

> Varias fuentes son blogs de terceros. Las obligaciones tributarias (facturación electrónica, GRE, SIRE) deben confirmarse con el contador según el régimen de cada empresa.
