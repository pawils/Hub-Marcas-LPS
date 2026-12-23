# Inventario de API legacy (Express)

> Generado el 2026-12-23 desde `server/routes/*.js`. Prefijo: `/api/negocios` salvo `artesanitas.routes.js`.
> Auth: **admin** = `requireNegocioAuth` (JWT); **super** = `requireSuperadmin`; **público** = sin auth. Este documento es el contrato que el frontend Next.js debe respetar.

## artesanitas.routes.js — montado en / (tienda)

| Método | Ruta | Auth | Middleware | Ubicación |
|---|---|---|---|---|
| GET | `/producto/:slug` | público |  | artesanitas.routes.js:160 |

## negocio-pedidos.routes.js

| Método | Ruta | Auth | Middleware | Ubicación |
|---|---|---|---|---|
| GET | `/:negocioSlug/pedidos/productos` | público |  | negocio-pedidos.routes.js:595 |
| GET | `/:negocioSlug/pedidos/seguimiento` | público | rate-limit | negocio-pedidos.routes.js:617 |
| GET | `/:negocioSlug/checkout/config` | público |  | negocio-pedidos.routes.js:829 |
| POST | `/:negocioSlug/pedidos` | público | rate-limit, uploadComprobante | negocio-pedidos.routes.js:841 |
| POST | `/:negocioSlug/checkout/mercadopago` | público | rate-limit | negocio-pedidos.routes.js:1047 |
| POST | `/:negocioSlug/pedidos/:codigo/checkout-mp` | público | rate-limit | negocio-pedidos.routes.js:1190 |
| POST | `/:negocioSlug/webhooks/mercadopago` | público |  | negocio-pedidos.routes.js:1278 |
| GET | `/:negocioSlug/bi-resumen` | admin |  | negocio-pedidos.routes.js:1381 |
| GET | `/:negocioSlug/pedidos` | admin |  | negocio-pedidos.routes.js:1591 |
| GET | `/:negocioSlug/pedidos/:id/comprobante` | admin |  | negocio-pedidos.routes.js:1680 |
| GET | `/:negocioSlug/pedidos/:id/pagos` | admin |  | negocio-pedidos.routes.js:1698 |
| POST | `/:negocioSlug/pedidos/:id/pagos` | admin | uploadComprobante | negocio-pedidos.routes.js:1716 |
| GET | `/:negocioSlug/pedidos/:id/pagos/:pagoId/comprobante` | admin |  | negocio-pedidos.routes.js:1798 |
| DELETE | `/:negocioSlug/pedidos/:id/pagos/:pagoId` | admin |  | negocio-pedidos.routes.js:1818 |
| POST | `/:negocioSlug/pedidos/reanalizar-pendientes` | admin |  | negocio-pedidos.routes.js:1837 |
| POST | `/:negocioSlug/pedidos/:id/reanalizar-voucher` | admin |  | negocio-pedidos.routes.js:1882 |
| PATCH | `/:negocioSlug/pedidos/:id` | admin |  | negocio-pedidos.routes.js:1919 |
| GET | `/:negocioSlug/artesanos` | admin |  | negocio-pedidos.routes.js:2094 |
| POST | `/:negocioSlug/artesanos` | admin |  | negocio-pedidos.routes.js:2136 |
| PATCH | `/:negocioSlug/artesanos/:id` | admin |  | negocio-pedidos.routes.js:2166 |
| GET | `/:negocioSlug/artesano-portal/:token` | token artesano | rate-limit | negocio-pedidos.routes.js:2211 |
| PATCH | `/:negocioSlug/artesano-portal/:token/pedido/:id` | token artesano | rate-limit | negocio-pedidos.routes.js:2317 |
| GET | `/:negocioSlug/push/vapid-public-key` | público |  | negocio-pedidos.routes.js:2431 |
| POST | `/:negocioSlug/push/subscribe` | público | rate-limit | negocio-pedidos.routes.js:2435 |
| DELETE | `/:negocioSlug/pedidos/:id` | admin |  | negocio-pedidos.routes.js:2465 |
| GET | `/:negocioSlug/pedidos/export` | admin |  | negocio-pedidos.routes.js:2556 |
| GET | `/:negocioSlug/pedidos/export.xlsx` | admin |  | negocio-pedidos.routes.js:2592 |
| GET | `/:negocioSlug/ventas/export.xlsx` | admin |  | negocio-pedidos.routes.js:2660 |
| GET | `/:negocioSlug/migration-snapshot` | admin |  | negocio-pedidos.routes.js:2964 |

## negocio-productos.routes.js

| Método | Ruta | Auth | Middleware | Ubicación |
|---|---|---|---|---|
| GET | `/:negocioSlug/productos` | público |  | negocio-productos.routes.js:62 |
| GET | `/:negocioSlug/productos/:id/foto/:posicion` | público |  | negocio-productos.routes.js:86 |
| GET | `/:negocioSlug/productos/admin` | admin |  | negocio-productos.routes.js:120 |
| POST | `/:negocioSlug/productos` | admin | uploadImagenes | negocio-productos.routes.js:138 |
| PATCH | `/:negocioSlug/productos/:id` | admin | uploadImagenes | negocio-productos.routes.js:280 |
| POST | `/:negocioSlug/productos/ia-descripcion` | admin | uploadImagenes | negocio-productos.routes.js:481 |
| DELETE | `/:negocioSlug/productos/:id` | admin |  | negocio-productos.routes.js:668 |
| GET | `/:negocioSlug/productos-estaticos/admin` | admin |  | negocio-productos.routes.js:728 |
| POST | `/:negocioSlug/productos-estaticos/:slug/migrar` | admin |  | negocio-productos.routes.js:747 |
| PATCH | `/:negocioSlug/productos-estaticos/:slug` | admin |  | negocio-productos.routes.js:781 |
| GET | `/:negocioSlug/productos-estaticos-pausados` | público |  | negocio-productos.routes.js:803 |

## negocio-reclamaciones.routes.js

| Método | Ruta | Auth | Middleware | Ubicación |
|---|---|---|---|---|
| GET | `/:negocioSlug/reclamaciones/proveedor` | público |  | negocio-reclamaciones.routes.js:229 |
| POST | `/:negocioSlug/reclamaciones` | público | rate-limit, uploadEvidencia | negocio-reclamaciones.routes.js:240 |
| GET | `/:negocioSlug/reclamaciones/consulta` | público | rate-limit | negocio-reclamaciones.routes.js:444 |
| GET | `/:negocioSlug/reclamaciones/admin` | admin |  | negocio-reclamaciones.routes.js:486 |
| PATCH | `/:negocioSlug/reclamaciones/config` | admin |  | negocio-reclamaciones.routes.js:528 |
| GET | `/:negocioSlug/reclamaciones/:id/evidencia` | admin |  | negocio-reclamaciones.routes.js:569 |
| PATCH | `/:negocioSlug/reclamaciones/:id/responder` | admin |  | negocio-reclamaciones.routes.js:594 |
| GET | `/:negocioSlug/reclamaciones/admin/export.xlsx` | admin |  | negocio-reclamaciones.routes.js:661 |

## negocio-talleres.routes.js

| Método | Ruta | Auth | Middleware | Ubicación |
|---|---|---|---|---|
| POST | `/auth/login` | público | rate-limit | negocio-talleres.routes.js:60 |
| POST | `/auth/change-password` | público | rate-limit | negocio-talleres.routes.js:92 |
| GET | `/:negocioSlug/brand-config` | público |  | negocio-talleres.routes.js:128 |
| GET | `/:negocioSlug/talleres` | público |  | negocio-talleres.routes.js:156 |
| POST | `/:negocioSlug/inscripciones` | público | rate-limit, uploadComprobante | negocio-talleres.routes.js:252 |
| GET | `/:negocioSlug/talleres/admin` | admin |  | negocio-talleres.routes.js:274 |
| POST | `/:negocioSlug/talleres` | admin |  | negocio-talleres.routes.js:292 |
| PATCH | `/:negocioSlug/talleres/:id` | admin |  | negocio-talleres.routes.js:316 |
| POST | `/:negocioSlug/inscripciones/manual` | admin | uploadComprobante | negocio-talleres.routes.js:361 |
| PATCH | `/:negocioSlug/inscripciones/:id` | admin |  | negocio-talleres.routes.js:383 |
| DELETE | `/:negocioSlug/inscripciones/:id` | admin |  | negocio-talleres.routes.js:424 |
| GET | `/:negocioSlug/inscripciones` | admin |  | negocio-talleres.routes.js:465 |
| GET | `/:negocioSlug/inscripciones/export` | admin |  | negocio-talleres.routes.js:523 |
| GET | `/:negocioSlug/inscripciones/export.xlsx` | admin |  | negocio-talleres.routes.js:554 |

## wms-inventario.routes.js

| Método | Ruta | Auth | Middleware | Ubicación |
|---|---|---|---|---|
| POST | `/:negocioSlug/inventario/generar-codigos` | admin |  | wms-inventario.routes.js:20 |
| POST | `/:negocioSlug/inventario/matricular-masivo` | admin |  | wms-inventario.routes.js:38 |
| GET | `/:negocioSlug/inventario/resumen` | admin |  | wms-inventario.routes.js:77 |
| POST | `/:negocioSlug/inventario/movimiento` | admin |  | wms-inventario.routes.js:152 |
| POST | `/:negocioSlug/inventario/conteo-masivo` | admin |  | wms-inventario.routes.js:245 |
| GET | `/:negocioSlug/inventario/export.xlsx` | admin |  | wms-inventario.routes.js:294 |
| GET | `/:negocioSlug/inventario/producto/:id/ficha` | admin |  | wms-inventario.routes.js:395 |

**Total: 70 endpoints (21 públicos).**
