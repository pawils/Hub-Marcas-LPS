# Arquitectura PRO 2027: Hub Marcas LPS (Artesanitas)

> Rama de trabajo: `pro-2027` · Inicio: 2026-12-22 · Estado: **Etapa 4 en curso**
> Este documento es la guía viva de la reestructuración. Cada etapa termina con su checklist marcado.

## Reglas del usuario (prevalecen sobre cualquier otra sección)
1. **Cero pérdidas de datos:** nada de `DROP`, `TRUNCATE`, resets ni alteraciones de columnas que borren registros.
2. **Desarrollo y pruebas solo contra la BD de prueba** (`artesanitas_test`, PostgreSQL 18 local, restaurada de un backup de producción) hasta validar.
3. **Endpoints de Node.js y tablas actuales intactos**: Next.js consume la API legacy (BFF). Lo nuevo es aditivo.
4. **Rutas:** `src/app/(shop)/` para la tienda pública y `src/app/(erp)/admin/` para los 8 módulos del ERP con sidebar fijo.
5. **ERP en azul (`#00355F`)** como estándar neutro, porque el ERP se venderá a otras empresas. La tienda usa la paleta de cada marca.
6. **Códigos de documento:** `PREFIJO-AAMM-NNNN` (ej. `DAP-2612-0135`), prefijo configurable por empresa, correlativo continuo por empresa.
7. **SUNAT** (facturación electrónica, GRE, SIRE): pendiente de corto plazo.
8. Etapa 6 según `docs/SEGURIDAD_Y_ETAPA6.md`.

## Etapas (orden aprobado)
- [x] **1. Auditoría:** `docs/db/esquema_actual.sql` (esquema real), `docs/API_LEGACY.md` (70 endpoints), `docs/INVESTIGACION_CAPACIDADES_2027.md`, `docs/SEGURIDAD_Y_ETAPA6.md`
- [x] **2. Base Next.js** en `apps/web` (independiente del legacy) + BFF hacia Express + login con cookie httpOnly
  - Next 16.5 + React 19.3 + Tailwind 4.3 + Zod 4 + iron-session; CSP con nonce en `/admin`, estática en la tienda
  - Verificado contra `artesanitas_test`: login correcto/incorrecto, redirección sin sesión, cookie no legible por JS, XSS por atributo bloqueado por CSP, cookie falsificada rechazada sin filtrar contenido
  - CI (`.github/workflows/web-ci.yml`): audit, lint, typecheck, tests, build · Dependabot semanal
  - Pendiente para la etapa 5: verificar en Railway que la IP real llegue al rate limit del legacy a través de los rewrites
- [ ] **3. ERP:** layout → Pedidos & Reservas (+ venta asistida y link de pago) → Inventario & WMS → Catálogo PIM → Entorno General → BI → Talleres → Inscripciones → Reclamaciones
  - [x] **3.1 Pedidos & Reservas (lectura y gestión)** · `src/lib/pedidos/*`, `/admin/pedidos`, `/admin/pedidos/[id]`
    - Nombre **actual** del producto por SKU → slug (56/56 líneas resueltas en la copia; 35 tenían nombre antiguo). El nombre vendido se conserva y se muestra como "Vendido como…"; la BD no se reescribe.
    - Dinero en céntimos. **Flete: recojo en taller gratis; Shalom/courier = pago en destino** (lo paga el cliente al courier; confirmado por la dueña el 23-dic, ~95-98% de los casos). Total a cobrar = productos; saldo = productos − pagado (igual que el legacy). Entre el 15 y 17-dic el checkout cobró S/ 10 en 4 pedidos: se muestra como "envío cobrado".
    - Columnas `fecha_*` son DATE: se muestran como fecha pura (convertirlas a hora Lima restaba un día con el legacy en UTC).
    - Filtros en la URL (vista, estado, pago, entrega, voucher, con saldo, orden, búsqueda sin tildes por código/cliente/teléfono/producto actual o vendido/SKU/guía), KPIs, paginación de 25.
    - Acciones vía `PATCH /pedidos/:id` legacy (sin modificarlo): cambio de estado en lote (máx. 50, sin cancelación), estado con confirmación para cancelar, despacho (courier + guía), pago acumulado, notas.
    - Comprobantes servidos por el BFF (`/admin/pedidos/[id]/comprobante`): sesión obligatoria, lista blanca de tipos, `no-store`, CSP `sandbox`.
    - Probado contra `artesanitas_test` (lectura, búsqueda por nombre antiguo, despacho, lote, bloqueo de cancelación) y restaurado el pedido de prueba.
    - Abonos (2°, 3° pago…) con comprobante opcional vía `POST /pedidos/:id/pagos` (suma al pagado y pasa a "Pagado 100%" al completar). El ajuste manual del pagado queda como corrección secundaria. Alertas de cobranza: pagado menor al pago inicial del checkout, "100%" con saldo, "pendiente" con pagos.
    - Caso `DAP-1226-0108` (producción, por corregir con la dueña): pagó 60 + 70 + 9.80 = 139.80. En BD figura pagado S/ 0 y el 2° pago se registró con captura pero monto S/ 0 (el legacy lo permite si hay archivo). Corrección: ajuste del pagado a S/ 130 + abono 3° de S/ 9.80. Validado en la BD de prueba.
    - Bugs del legacy anotados para la etapa 6: elegir "pendiente" pone el pagado en 0; un abono con archivo puede guardarse con S/ 0; borrar un abono no lo resta del pagado.
    - Deuda para etapa 6: endpoint v2 con paginación SQL y detalle por id (hoy el legacy devuelve todo), fecha real de despacho editable, venta asistida + link de pago.
  - [x] **3.2 Inventario & WMS (v1)** · `src/lib/inventario/*`, `/admin/inventario`, `/admin/inventario/[id]`
    - Listado por SKU/EAN con estado (disponible, bajo mínimo, agotado, preventa, inactivo), costo, precio vigente (oferta solo si es menor), margen y valorización; filtros en URL; KPIs.
    - Ficha con kardex (últimos 100) y movimientos: entrada, recepción de artesano, conteo físico, merma (motivo obligatorio en merma y conteo). El usuario real se registra en la referencia (el legacy guarda siempre 'admin').
    - **Solo endpoints de lectura sin efectos**: `/productos/admin` y `/inventario/producto/:id/ficha`. No se usa `GET /inventario/resumen`, que asigna SKU/EAN, desactiva duplicados y cambia políticas de preventa al leer.
    - Datos: 49 de 62 SKUs activos sin costo → la valorización a costo es parcial (se indica en el KPI). Las ventas web descuentan stock desde el 15-dic.
    - Deuda etapa 6: movimiento transaccional (UPDATE + INSERT en una transacción con bloqueo de fila), columna de usuario real, kardex global paginado de solo lectura, stock comprometido por reservas, multi-almacén/ubicaciones.
  - [x] **3.3 Catálogo PIM (v1)** · `src/lib/pim/*`, `/admin/pim`, `/admin/pim/[id]`, `/admin/pim/nuevo`
    - Listado con calidad de ficha (foto real, descripción ≥ 60, costo, características, medidas, clasificación), filtros por colección/calidad/publicación y KPIs.
    - Alta y edición de ficha con errores por campo (Zod): oferta < precio, preventa exige fecha, texto plano (se eliminan etiquetas HTML y caracteres de control).
    - El PIM **no** toca stock (solo kardex en Inventario) ni SKU/EAN (vínculo con pedidos). Los productos se ocultan, no se borran. Un alta entra con stock 0.
    - `vender_sin_stock` solo se envía si cambia: el legacy reescribe `politica_sin_stock` al recibirlo. `costo_artesano` es NOT NULL: “sin costo” = 0.
    - Fotos: compresión a WebP (máx. 1600 px) en el navegador; en el servidor se valida la firma real del archivo (JPG/PNG/WEBP, ≤ 3 MB, máx. 6) y solo se conservan URLs que el producto ya tenía (no se pueden inyectar imágenes externas).
    - Datos de la BD de prueba: calidad promedio 44 %; 49 sin costo, 12 sin foto real, 31 con descripción corta.
    - Deuda etapa 6: GET de producto por id, guardado de fotos transaccional (hoy el legacy borra y reinserta sin transacción), fotos a Cloudflare R2, variantes, historial de precios, usuario real en auditoría.
  - [x] **3.4 Entorno General (panel de inicio)** · `src/lib/dashboard/*`, `/admin`
    - KPIs: ventas del mes vs. el **mismo tramo** del mes anterior (no contra un mes completo), por cobrar, pedidos en curso, quiebres de stock.
    - Bandeja "Requiere atención" ordenada por gravedad: reclamos fuera de plazo o por vencer (15 días hábiles, INDECOPI), cobros por revisar, comprobantes sospechosos, entregas comprometidas vencidas, stock, preventas con fecha pasada y productos sin costo. Cada alerta enlaza a la lista filtrada.
    - Ventas de 6 meses (SVG del servidor, sin estilos inline por la CSP, tooltip y tabla accesible), pedidos por etapa, entregas de los próximos 7 días, próximos talleres y últimos pedidos.
    - Fuentes de solo lectura; reclamaciones y talleres son opcionales: si fallan, el panel lo indica en lugar de mostrar ceros.
    - Hallazgo (BD de prueba, 23-dic): 13 reservas con entrega prometida al 16-dic siguen sin despachar y 14 preventas muestran fechas ya pasadas en la tienda.
  - [x] **3.5 Libro de Reclamaciones** · `src/lib/reclamaciones/*`, `/admin/reclamaciones`, `/admin/reclamaciones/[id]`
    - Plazo legal recalculado en el BFF (`plazos.ts`): 15 días hábiles desde el día siguiente a la presentación (hora de Lima), fines de semana, feriados fijos y Jueves/Viernes Santo. Ante discrepancia con la fecha registrada se usa la **más temprana**.
    - Estados: fuera de plazo, vence hoy, por vencer (≤ 5 días hábiles), en plazo, respondido a tiempo / fuera de plazo; KPI de cumplimiento.
    - Respuesta formal: texto plano, mínimo 40 caracteres, **confirmación explícita** (el legacy envía correo al consumidor) y bloqueo tras responder; el servidor revisa el estado real antes de escribir (sin correos duplicados). El resultado del envío se muestra siempre (si el correo no sale, se indica comunicarlo por otro medio).
    - Evidencia (solo imágenes, CSP sandbox) y exportación Excel (descarga, lista blanca de tipo) vía BFF; datos del proveedor editables (solo afectan hojas nuevas).
    - **Bugs del legacy corregidos** (commit aparte; publicado en `main` como a5f5a99 el 23-dic-2026 con aprobación): el PATCH de respuesta fallaba siempre en PostgreSQL (42P08) → nadie podía responder ni cambiar estado; la fecha límite salía como "Fri Jan 15" y los días restantes siempre 0 (también en la consulta pública y en el Excel para INDECOPI).
    - Dato a corregir: la dirección fiscal guardada contiene un texto pegado ("…TRUJILLOerú · Establecimiento Virtual…").
    - Sesión: `await io()` antes de que iron-session lea el reloj (elimina el aviso de Cache Components en todas las rutas).
  - [x] **3.6 Talleres & Inscripciones** · `src/lib/talleres/*`, `/admin/talleres`, `/admin/talleres/[id]`, `/admin/talleres/nuevo`, `/admin/inscripciones`
    - Talleres: próximos primero, inscritos y personas (con acompañantes), cobrado y por cobrar por taller; crear/editar/ocultar; enlace público `/inscripcion?taller=ID` para redes (`PUBLIC_SITE_URL`).
    - Inscripciones: búsqueda (sin tildes), filtros por taller y pago, paginación, exportación Excel vía BFF, registro manual (WhatsApp/Instagram/TikTok/llamada) con las mismas reglas que el formulario público (acompañante obligatorio en talleres para niños, WhatsApp único por taller).
    - Pagos: se registra el **monto acumulado** y el estado (pendiente / adelanto / pagado) se **deriva** del monto frente al precio, en el servidor; no puede superar el precio. Eliminación en dos pasos.
    - Legacy: campo aditivo `taller_id` en `GET /inscripciones` (si falta, el BFF empareja por nombre + fecha).
    - **Bugs del legacy corregidos** (commit aparte `fix(talleres)`; publicado en `main` como 42e2857 el 23-dic-2026): el formulario público mostraba "Invalid Date" en cada taller; el Excel de inscripciones podía mostrar la fecha del taller un día antes en un servidor UTC.
  - [x] **3.7 BI & Rentabilidad** · `src/lib/bi/*`, `/admin/bi`
    - Calculado en el BFF desde pedidos + catálogo (no se usa `GET /bi-resumen`: toma el `0.00` por defecto de costo como costo real y da márgenes ~100 %).
    - Períodos: este mes (vs. mismo tramo del mes anterior), mes anterior, 90 días, año, todo. Ventas = productos sin flete ni cancelados, repartidas entre líneas sin perder céntimos.
    - Costo por línea: el registrado en el pedido (si > 0) repartido por venta; si no, costo actual del producto × unidades; si tampoco, **desconocido**. Margen solo sobre ventas con costo + **cobertura** visible; aviso con enlace al PIM para completar costos.
    - Rentabilidad por línea / colección, top 25 productos, serie mensual (un mes se grafica con 5 de contexto). Exporta el reporte de ventas del legacy para el período.
    - **Bug del legacy corregido** (commit aparte `fix(bi)`; publicado en `main` como 47c9c7e el 23-dic-2026): el Excel de ventas mostraba margen = venta completa en productos sin costo.
- [ ] **4. Tienda:** catálogo, producto, colecciones, carrito (100% / reserva S/ 30), rastreo, talleres, cumpleaños, inscripciones
  - [x] **4.1 Catálogo, ficha y carrito** · `src/lib/tienda/*`, `app/(shop)/`
    - Convivencia: Next responde `/` y `/producto/[slug]` (misma URL que el legacy); todo lo demás (checkout, `/pedido`, seguimiento, landings, libro, scripts) lo sirve el legacy por el rewrite `fallback` en el mismo dominio. Esas páginas no reciben la CSP de la tienda (`LEGACY_PAGES` en `next.config.ts`).
    - Catálogo en caché (`'use cache'`, tag `catalogo`, 1 min) desde `GET /productos` + estáticos pausados (siguen ocultos). Si el legacy falla, la caché dura segundos y se muestra un aviso. Guardar en el PIM o mover stock invalida la caché (`updateTag`).
    - Fichas prerenderizadas con `generateStaticParams`; metadatos OG, canónica y JSON-LD `Product` (sin valoraciones inventadas). Un slug inexistente muestra un 404 propio con `noindex` (con Cache Components el estado HTTP es 200, documentado por Next).
    - Filtros por URL (disponibilidad, categoría, colección, precio, búsqueda sin tildes, orden) con conteos por faceta; agotados al final; fotos estáticas optimizadas por `next/image` (AVIF/WebP, solo `/imagenes/**` sin query).
    - Carrito compartido con el legacy (`localStorage artesanitas_cart_v1`, mismo formato): la preventa siempre se reserva con S/ 30; un carrito mixto son **dos pedidos** (`/checkout` cobra la entrega inmediata y deja la preventa; `/pedido` la reserva), como en el legacy. Fechas de entrega ya pasadas se muestran "por confirmar".
    - **Fuga corregida en el legacy** (commit aparte `fix(security)`; publicado en `main` como 169f3aa el 23-dic-2026, verificado en producción): `GET /productos` público devolvía `costo_artesano`, `ubicacion_almacen`, `stock_minimo` y `ultimo_conteo_at`.
  - [x] **4.2 Checkout en Next** · `/checkout`, `src/lib/tienda/checkout.ts`
    - **Decisión del dueño (23-dic-2026): pago al 100 % por defecto.** La reserva de S/ 30 por pieza en preventa queda como opción secundaria (reduce el seguimiento de saldos). La tienda ya no titula "reserva con S/ 30".
    - **Un checkout = un pedido**, aunque mezcle piezas en stock y en preventa (el legacy ya lo soporta: calcula el adelanto por ítem). Un pedido mixto se entrega junto cuando está lista la preventa (se avisa al cliente).
    - El carrito guardado se contrasta con el catálogo vigente: precio y modalidad salen del catálogo; se quitan piezas retiradas/agotadas y se ajusta la cantidad al stock, con avisos.
    - Envío desde el navegador a `POST /pedidos` y `POST /checkout/mercadopago` del legacy (mismo formato), a través del rewrite: el límite antispam por IP y Meta CAPI siguen viendo al cliente real. Yape/Plin con QR + captura obligatoria (JPG/PNG/WEBP/GIF/HEIC ≤ 5 MB); Mercado Pago solo si `checkout/config` lo habilita (hoy no). Retorno de MP (`?codigo&mp=`) muestra la confirmación o el error conservando el carrito.
    - Datos del cliente recordados en el navegador (`artesanitas_customer_v1`, formato legacy). DNI 8 dígitos, celular peruano (acepta +51), agencia obligatoria para Shalom.
    - **Legacy aditivo:** regla única `esPreventaServidor()` (la usa el alta de pedidos) publicada como `es_preventa` en `GET /productos`; `PUBLIC_SITE_URL` opcional para las back_urls y el webhook de Mercado Pago cuando Next esté delante (sin la variable, igual que antes).
    - **Bug del legacy detectado:** la tienda actual muestra "reserva S/ 30" para todo producto con "vender sin stock", pero el servidor solo acepta reserva para su lista de preventa o sin stock. Con *Taza Feliz Navidad* y *Tazas Caspianas* (con stock) el cliente paga S/ 30 y el pedido queda como **pagado al 100 %**. La tienda Next usa `es_preventa`. **Corregido en producción** el 23-dic-2026 (`main` 7798ab0 + dc65844): la tienda actual solo ofrece la reserva si el servidor la acepta y reconcilia los carritos guardados.
    - Pendiente para 4.4: evento Purchase del Meta Pixel en el navegador (CAPI del servidor sí se envía).
  - [x] **4.3 Páginas públicas restantes**
    - [x] **Rastreo** `/seguimiento` · `src/lib/tienda/seguimiento.ts`. Misma API pública (`GET /pedidos/seguimiento?q=`) y mismas 5 etapas. Busca por código (también los antiguos `ART-AAAA-XXXX`) o DNI; solo el código queda en la URL (`?codigo=`, que ya usan los enlaces del ERP y las notificaciones; `?dni=` se acepta y se quita). Pago del saldo con Mercado Pago (si está activo, host validado) y avisos push con el `sw.js` del legacy.
    - [x] **Libro de Reclamaciones** `/libro-de-reclamaciones` · `src/lib/tienda/reclamaciones.ts`. Mismos campos y validaciones que `POST /reclamaciones` (documento según tipo, apoderado si es menor, evidencia opcional ≤ 5 MB), todos los errores a la vez. Hoja oficial (Anexo I) en la página y se imprime/guarda en PDF sin ventana emergente. Consulta por N.º de hoja + documento. Datos del proveedor desde `GET /reclamaciones/proveedor` (caché 1 min). *Dato pendiente del dueño:* la dirección fiscal guardada se ve cortada ("…TRUJILLOerú · Establecimiento Virtual…"); se corrige en el ERP → Reclamaciones → Proveedor.
    - [x] **Talleres y cumpleaños** `/talleres` · `src/lib/tienda/experiencias.ts`. Próximos talleres desde `GET /talleres` (caché con tag `talleres`; el ERP lo invalida al crear o guardar un taller), paquetes de cumpleaños (S/ 65 · 85 · 95 por persona, desde 5 participantes) y taller de parejas con WhatsApp. El menú "Talleres" apunta aquí (antes a `/inscripcion`).
    - [x] **Inscripción** `/inscripcion?taller=<id>`. Mismo `POST /inscripciones` (multipart). Pago al 100 % preseleccionado, o separar con S/ 20; QR Yape/Plin compartido con el checkout (`_components/pago-qr.tsx`); captura obligatoria; acompañantes para talleres de niños. *Deuda del legacy (etapa 6):* el servidor no guarda la captura ni el monto elegido: solo los adjunta al correo `email_notif`, que hoy no está configurado. Por eso la confirmación ofrece "Avisar por WhatsApp" con el taller y el monto.
    - [x] **Colección Rapunzel** `/rapunzel`. Mismo criterio de productos que el legacy, filtros por URL (`?ver=stock|plato|preventa`) y el carrito/checkout de la tienda (sin el cajón propio del legacy).
    - [x] **`/pedido`** ya no es un formulario: `?producto=<slug|alias>` (alias de anuncios de `pedido.js`, con o sin tildes) agrega la pieza al carrito y abre `/checkout` (100 % por defecto, reserva opcional si es preventa); `?coleccion=rapunzel` → `/rapunzel`; sin producto válido → catálogo de preventa. Conserva `utm_*`, `fbclid` y `gclid` al redirigir.
    - Quedan en el legacy (fallback, sin CSP de la tienda): `/registros` (ERP antiguo) y `/taller-artesano` (portal interno de artesanos). Las URLs viejas (`/pedido.html`, `/artesanitas/...`) siguen sirviéndose del legacy hasta los 301 de la 4.4.
    - **Píxel de Meta:** las páginas legacy (home, `/pedido`, `/checkout`, `/rapunzel`, `/inscripcion`) lo cargan; las de Next todavía no. Es requisito de la 4.4 antes de cualquier publicación de la tienda Next (PageView, ViewContent, AddToCart, InitiateCheckout, Purchase y Lead de inscripción).
  - [x] **4.4 Píxel de Meta, 301 y SEO**
    - **Medición** (`src/lib/tienda/analitica.ts`, `_components/analitica.tsx`). **Artesanitas es independiente de Los Pilares (marca aliada): solo usa su píxel 851775257895823** (`NEXT_PUBLIC_META_PIXEL_ID`, el mismo de `negocios.meta_pixel_id` y la CAPI) y **su propio GA4** (`NEXT_PUBLIC_GA_ID`, aún por crear; sin él no se carga GA). El píxel de Los Pilares (1563612551863150) y su Tag Manager (GTM-N4N98THX) se quitaron también del legacy (publicado en `main` como bccbea0, 23-dic-2026). Eventos Meta / GA4: PageView/page_view (cada navegación), ViewContent/view_item (ficha), ViewContent/view_item_list (Rapunzel), AddToCart/add_to_cart, InitiateCheckout/begin_checkout, Purchase/purchase (`eventID` y `transaction_id` = código de pedido; Meta deduplica con la CAPI; una vez por pedido y pestaña; valor = lo pagado), Lead/generate_lead (inscripción), Contact/contact_whatsapp. El pedido envía `_fbp`/`_fbc` a la CAPI. **Solo carga los scripts reales en `artesanitas.lospilares.pe`**; en local registra en `window.__analiticaLog` (forzable con `NEXT_PUBLIC_ANALITICA_FORZAR=1`). No replica el Lead del legacy al completar los datos del checkout.
    - **301** en `next.config.ts` (`redirects`): `.html` antiguos (que el legacy seguía sirviendo con las páginas viejas), `/artesanitas-*`, `/artesanitas/*`, `/reclamaciones`, `/coleccion/rapunzel`, `/cumpleanos`, `/artesanitas/producto/:slug`. La query se conserva. Los enlaces a `/#talleres` y `/#cumpleanos` se redirigen en el navegador a `/talleres`.
    - **SEO:** `robots.txt` (bloquea `/admin`, `/api/` salvo las fotos de producto, `/checkout`, `/pedido`, ERP legacy) y `sitemap.xml` (páginas públicas + productos vendibles con fotos); canónica en la home (los filtros no duplican), JSON-LD `Store` en la home, `Product` en fichas.
    - **Regla del dueño (23-dic-2026): no hay pago contra entrega.** El saldo de una reserva se paga **antes** de preparar el pedido; con el 100 % pagado se despacha por Shalom o se avisa para recoger. Textos corregidos en Next (checkout, confirmación, ficha, rastreo) y en el legacy (publicado en `main` como 04dcd8a, 23-dic-2026: "Saldo al entregar", "Saldo pendiente (al entregar)", `/pedido`).
    - Para la etapa 5: tras Next, la CAPI recibe la IP del servidor Next (el rewrite no añade `X-Forwarded-For`); hay que reenviarla para no perder coincidencia.
- [ ] **5. Checklist de Railway** (servicio nuevo, `*.railway.internal`, switch final por el usuario) → **`docs/RAILWAY_ETAPA5.md`**
  - Preparado (23-dic-2026): legacy listo para ir detrás de Next (0762944: escucha IPv6, tope IA 15 s, CAPI) y config del servicio Next (53b134b: `railway.json`, `/healthz`, `proxyTimeout` 60 s, build sin red privada). IP real verificada en el código de Next (`X-Forwarded-For` pasa intacto; BFF la reenvía).
  - Hecho (23-dic-2026): legacy publicado en `main` (310a721); servicio `tienda` creado (rama `pro-2027`, `/apps/web`) y funcionando en `https://tienda-production-f94d9f37.up.railway.app` con datos reales.
  - Falta: `PUBLIC_SITE_URL` en `web`, validación del dueño (ERP con su usuario), `NEXT_PUBLIC_GA_ID`, TTL del DNS y el cambio de dominio (dueño).
- [ ] **6. Backend aditivo y seguridad** (ver documento propio)

> Las secciones de abajo son el borrador original (2026-12-22). Donde contradigan las reglas de arriba, prevalecen las reglas.

## 1. Por qué

El e-commerce y el ERP nacieron rápido y funcionan, pero no escalan:

| Problema | Impacto hoy |
|---|---|
| Las ventas por redes no entran al ERP (control manual aparte) | El 60/40 web/redes no se puede medir; doble trabajo |
| "Nuevo Pedido" del ERP usa el formulario público | Envía Purchase falso a Meta CAPI; límite de 10 pedidos / 15 min |
| Los pedidos guardan una copia del nombre del producto, sin FK | Registros muestra nombres antiguos (ej. Rapunzel Borgoña) |
| Validación y descuento de stock sin transacción | Puede venderse más stock del que hay (sobreventa silenciosa) |
| Un solo `estado_pedido` mezcla venta, taller y logística | No se modelan despachos parciales, guías ni fechas reales |
| Fotos y vouchers en BYTEA dentro de PostgreSQL | La BD y los backups crecen; no hay CDN |
| Catálogo con 4 fuentes de verdad | Cada cambio de precio requiere "sincronizar" |
| Tailwind compilado en el navegador (407 KB) y JPEG pesados | La web carga lenta en el navegador de Instagram o TikTok |
| Archivos de 3.000 a 5.000 líneas, sin tests ni CI | Cada cambio es arriesgado |

## 2. Stack objetivo

| Capa | Tecnología | Motivo |
|---|---|---|
| Monorepo | npm workspaces (`apps/*`, `packages/*`) | Un repo, código de dominio compartido |
| Web (tienda + ERP) | **Next.js (App Router) + React + TypeScript estricto** | SSR/ISR para SEO y velocidad en la tienda; app rica para el ERP |
| UI | **Tailwind CSS v4 compilado** + componentes propios accesibles (Radix primitives) | Mismo lenguaje visual actual, ~25 KB de CSS |
| Tablas ERP | TanStack Table + paginación en servidor | Escala a miles de pedidos |
| Validación | Zod (compartida entre cliente y servidor) | Un contrato único |
| Base de datos | PostgreSQL 18 (local) / Railway (prod) + **Drizzle ORM** y migraciones SQL versionadas | Tipado de punta a punta; sin migraciones en el arranque |
| Trabajos en segundo plano | **pg-boss** (cola sobre Postgres) en `apps/worker` | Voucher IA, Meta CAPI, emails, push, procesamiento de imágenes, sin Redis |
| Archivos | **Cloudflare R2** (S3) + `sharp` | Fotos públicas por CDN en WebP/AVIF; vouchers privados con URL firmada |
| Auth | Sesión JWT en cookie httpOnly (`jose`), roles | owner, admin, vendedor, almacén; portal artesano por token |
| Pagos | Mercado Pago (credenciales por negocio) | Igual que hoy, con webhook idempotente |
| Calidad | Vitest (unitarios), Playwright (e2e), ESLint, `tsc --noEmit` | |
| CI | GitHub Actions: lint, typecheck, test y build en cada PR | |
| Observabilidad | Logs estructurados (pino), healthchecks, Sentry opcional | |

## 3. Estructura del repositorio

```
/                      ← app legacy Express (sigue en producción hasta el corte)
├─ server/  public/      (legacy, sin cambios de fondo salvo hotfixes)
├─ apps/
│  ├─ web/             Next.js: tienda (/), ERP (/admin), seguimiento, libro, portal artesano
│  └─ worker/          procesos pg-boss
├─ packages/
│  ├─ db/              esquema Drizzle, migraciones, seeds, scripts de backfill
│  ├─ core/            dominio puro (precios, stock, máquinas de estado, códigos); 100% testeado
│  └─ config/          tsconfig y eslint compartidos
└─ docs/
```

## 4. Modelo de datos v2 (expand → migrate → contract)

Regla: **solo cambios aditivos** mientras el legacy siga vivo. El legacy no se rompe; las tablas nuevas se llenan por backfill y por triggers de compatibilidad.

### Nuevas entidades
- **clientes**: `negocio_id, tipo_doc (DNI|CE|RUC|PAS), num_doc, nombre, whatsapp (E.164), email, ciudad`. Única por `(negocio_id, tipo_doc, num_doc)`. Agrupa compras de un mismo cliente sin importar el canal.
- **pedido_lineas**: `pedido_id, producto_id (FK), sku, nombre_snapshot, cantidad, precio_unitario, descuento, modalidad (reserva|compra), es_preventa, fecha_compromiso`. **La UI muestra el nombre vigente del producto (por FK)**; el snapshot queda para comprobantes y auditoría.
- **pagos**: unifica abono inicial, pagos adicionales y Mercado Pago. `metodo, proveedor, referencia_operacion, monto, estado (pendiente_verificacion|verificado|rechazado), verificacion_ia jsonb, archivo_id, registrado_por, pagado_at`.
- **despachos** + **despacho_lineas** (estilo *delivery* SAP / *shipment* WMS): `codigo DES-…, courier, servicio, guia, sede/ciudad destino, bultos, peso, costo_envio, estado (planificado|preparado|despachado|en_transito|entregado|incidencia|devuelto), fecha_planificada, fecha_despacho_real, fecha_entrega_real`. Permite despachos parciales y fechas reales editables.
- **archivos**: metadatos de objetos en R2 (`bucket, key, mime, bytes, ancho, alto, sha256, visibilidad, entidad, entidad_id`).
- **pedido_eventos**: auditoría (quién hizo qué y cuándo, con un diff en JSON).
- **secuencias_documento**: correlativos por negocio, tipo y periodo, sin carreras (`DAP-1226-0135`, `DES-1226-0001`).

### Cambios en `negocio_pedidos` (cabecera)
`cliente_id, canal (web|instagram|facebook|tiktok|whatsapp|presencial), vendedor_id, utm_source/medium/campaign/content/term, landing_path, fbclid, estado_comercial, estado_fulfillment, version` (bloqueo optimista). `estado_pedido` se mantiene en modo compatibilidad hasta el corte.

### Catálogo
`negocio_productos` es la **única** fuente de verdad. Se eliminan el HTML estático, `PRODUCTOS_PREVENTA` y `server/data/artesanitas-productos.js` (los datos se migran a la BD). Las variantes (color, líneas, plato) se agrupan con `grupo_variante` + `atributos jsonb` en la fase 1b.

## 5. Fases

### Fase 0: Fundaciones
- [x] Rama `pro-2027` y este documento
- [ ] BD local PostgreSQL 18 con la copia de producción (`pg_dump`), fuera de OneDrive
- [ ] Monorepo (npm workspaces), `packages/config`, TypeScript estricto
- [ ] `packages/db`: introspección del esquema actual con Drizzle (línea base)
- [ ] CI en GitHub Actions

### Fase 1: Datos v2
- [ ] Migraciones aditivas de las entidades nuevas
- [ ] Backfill: clientes, pedido_lineas (con FK por id/sku/slug/nombre; reporte de líneas sin match), pagos, despachos históricos
- [ ] Triggers de compatibilidad legacy → v2
- [ ] Nombres de productos corregidos en todo el ERP

### Fase 2: Núcleo de dominio y API
- [ ] Checkout transaccional (stock con `SELECT … FOR UPDATE`)
- [ ] **Venta asistida** (canal, vendedor, sin CAPI, sin rate limit público)
- [ ] UTM/fbclid/landing en pedidos web
- [ ] Voucher IA y Meta CAPI asíncronos (pg-boss)
- [ ] Webhook Mercado Pago idempotente con validación de monto
- [ ] Despachos: crear, parciales, fechas reales, guías

### Fase 3: ERP en Next (`/admin`)
Orden: Pedidos + Venta asistida → Despachos → Clientes → Inventario/WMS → Catálogo → BI → Talleres → Artesanos → Reclamaciones.

### Fase 4: Archivos en R2
- [ ] Bucket público (fotos) y privado (vouchers/evidencias), dominio CDN
- [ ] Subida con variantes WebP/AVIF; URLs firmadas para privados
- [ ] Migración en segundo plano de BYTEA → R2, verificación por sha256 y limpieza

### Fase 5: Tienda en Next
Catálogo (ISR), ficha de producto, carrito, checkout, landings (Rapunzel, Navidad), seguimiento, libro de reclamaciones. Meta: LCP < 2 s en 4G y redirects 301 de URLs antiguas.

### Fase 6: Corte
DNS/servicio a Next, retiro del Express legacy, contract de columnas obsoletas, backups y monitoreo.

## 6. Reglas de trabajo
- Nada se despliega a producción sin pasar por la BD local con datos reales (y por staging cuando exista).
- Migraciones: archivos SQL versionados, nunca en el arranque del servidor, nunca con datos personales en el código.
- Cada fase se mergea a `main` por PR con CI en verde.
- Los datos de clientes (dump) viven fuera del repo y fuera de OneDrive.
