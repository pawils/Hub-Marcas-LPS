# Seguridad y Etapa 6: criterio de implementación

> 2026-12-23 · Decisión delegada por el usuario: "trabajar de forma segura y profesional, evitando hackeos".
> Reglas inquebrantables: **cero migraciones destructivas**, **endpoints legacy intactos**, **todo se prueba en `artesanitas_test` antes de producción**, **backup antes de cada paso a producción**, **aviso antes de cada despliegue**.

## 1. Hallazgos de seguridad del sistema actual

| # | Hallazgo | Riesgo | Dónde |
|---|---|---|---|
| H1 | Token de sesión en `localStorage` y **CSP desactivado** | Un XSS roba la sesión del admin | `registros.js`, `server.js:29` |
| H2 | El rastreo público acepta **solo DNI** o código correlativo | Exposición de pedidos de terceros (productos, montos, sede, guía); enumeración de códigos | `negocio-pedidos.routes.js:617` |
| H3 | Sesiones de 12 h **no revocables**, sin 2FA | Un token filtrado sirve hasta que vence | `negocio-auth.middleware.js:23` |
| H4 | La app se conecta a PostgreSQL como **superusuario `postgres`** | Un SQL injection tendría control total de la BD | Variables de Railway |
| H5 | Aislamiento entre empresas solo por `WHERE negocio_id` en el código | Un bug filtra datos entre empresas (crítico para el SaaS) | Todas las rutas |
| H6 | Webhook de Mercado Pago sin validación de monto ni idempotencia persistente | Un pago menor podría marcar el pedido como pagado | `negocio-pedidos.routes.js:1278` |
| H7 | Stock sin transacción | Sobreventa | `:779` y `:801` |
| H8 | Vouchers en BYTEA, sin verificar el tipo real (magic bytes) ni limpiar metadatos EXIF | Archivos maliciosos, filtración de ubicación por EXIF | Subidas |
| H9 | Datos personales (DNI y celular) escritos en `migrate.js` | PII en el historial de git | `migrate.js:555` |
| H10 | Esquema real ≠ `migrate.js` (columnas duplicadas `cliente_*` vs `nombre/dni/whatsapp`) | Bugs silenciosos por leer la columna equivocada | `docs/db/esquema_actual.sql` |

## 2. Arquitectura de seguridad del nuevo sistema (Next.js)

1. **BFF (Backend-for-Frontend):** el navegador **nunca** ve el JWT. Next guarda la sesión en una cookie `httpOnly; Secure; SameSite=Lax` y, al reenviar a Express, añade el `Authorization` del lado del servidor.
2. **CSRF:** verificación de `Origin`/`Host` en toda mutación + SameSite.
3. **CSP estricta con nonce** por request, más HSTS, `frame-ancestors 'none'`, `Permissions-Policy` y `Referrer-Policy`.
4. **Validación con Zod** de toda entrada (formularios) y de toda respuesta del legacy.
5. **Rol de BD de mínimo privilegio** (`app_web`) para el código nuevo, sin permisos de DDL y **con Row Level Security por `negocio_id`**. El legacy sigue con su rol actual hasta el corte (RLS no lo afecta, así que no se rompe nada).
6. **Sesiones revocables:** columna aditiva `token_version` en `negocio_usuarios`. Cerrar sesión en todos lados = incrementarla.
7. **2FA TOTP** para owner y admin (P1).
8. **Rastreo v2:** código **+ últimos 4 dígitos del WhatsApp**, respuestas idénticas cuando algo no coincide (sin enumeración) y rate limit. El endpoint viejo se restringe recién en el corte.
9. **Archivos:** validación por magic bytes, límite de tamaño, re-codificación de imágenes con `sharp` (elimina EXIF y payloads), vouchers en bucket **privado** con URL firmada de 5 minutos.
10. **Supply chain:** `npm audit` + Dependabot + escaneo de secretos (gitleaks) en CI; dependencias con versión fija.
11. **Observabilidad:** logs estructurados sin PII; alertas por picos de 401/429.
12. **Backups:** backups de Railway + `pg_dump` periódico fuera de Railway, con un **simulacro de restauración** documentado.

## 3. Etapa 6: orden de implementación (aditivo)

| Orden | Cambio | Tipo | Notas |
|---|---|---|---|
| 6.1 | Rol `app_web` + RLS en tablas existentes (solo políticas; legacy no afectado) | BD aditiva | Primero en local |
| 6.2 | `token_version` y auditoría (`auditoria_eventos`) | BD aditiva | |
| 6.3 | `secuencias_documento` + función `siguiente_codigo(negocio, tipo)` con formato **PREFIJO-AAMM-NNNN** | BD aditiva | Prefijo configurable por empresa (DAP para Artesanitas). Los códigos viejos no cambian |
| 6.4 | `clientes` + backfill desde pedidos (dedupe por DNI/WhatsApp) | BD aditiva | Con consentimiento de marketing (Ley 29733) |
| 6.5 | `pedido_lineas` con FK a producto + backfill (por id → sku → slug → nombre) + reporte de líneas sin match | BD aditiva | Corrige los nombres desde la raíz |
| 6.6 | Columnas aditivas en pedidos: `canal`, `vendedor_id`, `utm_*`, `landing_path`, `cliente_id` | BD aditiva | |
| 6.7 | **Venta asistida + link de pago** (nuevo servicio TS) | Código nuevo | Sin CAPI, con auditoría |
| 6.8 | `pagos` unificados + webhook MP v2 (monto + idempotencia) | BD aditiva + código nuevo | |
| 6.9 | `despachos` + `despacho_lineas` (fechas reales, parciales, guía) | BD aditiva | Pendiente SAP/WMS |
| 6.10 | Checkout v2 transaccional (stock con `FOR UPDATE`, reserva por pedido) | Código nuevo | El checkout legacy sigue igual hasta el corte |
| 6.11 | Cloudflare R2 + tabla `archivos` + copia en segundo plano desde BYTEA (sin borrar) | BD aditiva | Requiere bucket y claves del usuario |
| 6.12 | Variantes de producto, cupones, cupo de preventa | BD aditiva | |
| 6.13 | Facturación electrónica (PSE/OSE) | Pendiente | **Pendiente de corto plazo**: consulta con la dueña sobre el régimen |
| 6.14 | Limpieza en el corte: retiro de PII de `migrate.js`, rotación de `JWT_SECRET`, contract de columnas duplicadas | Contract | Solo tras el switch final y con backup |

Cada paso: migración SQL versionada (**solo** `CREATE`/`ADD`; sin `DROP`/`TRUNCATE`/`ALTER … TYPE`), prueba en `artesanitas_test`, verificación de conteos antes y después, y aprobación antes de producción.
