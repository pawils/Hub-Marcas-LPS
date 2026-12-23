# Etapa 5 · Checklist de Railway (tienda Next delante del legacy)

> Preparado el 23-dic-2026. **El cambio de dominio lo hace el dueño.** Nada de esto toca la base de datos.

## Estado actual de producción (proyecto "Hub Marc LPS", entorno `production`)

| Servicio | Qué es | Build | Red |
|---|---|---|---|
| `web` | Express legacy (tienda antigua + API + ERP antiguo) | `Dockerfile`, `npm start`, puerto 3000 | dominio `artesanitas.lospilares.pe` → 3000 · privado `web.railway.internal` |
| `Postgres` | Base de datos | — | privada |

Variables de `web`: `DATABASE_URL`, `DEFAULT_TENANT_SLUG`, `GEMINI_API_KEY`, `JWT_SECRET`, `NODE_ENV`. **No tiene `PUBLIC_SITE_URL`** (hace falta antes del cambio). Sin Mercado Pago, CAPI, Resend ni VAPID configurados por variables.

## Arquitectura destino

```
cliente → artesanitas.lospilares.pe → servicio `tienda` (Next, apps/web)
                                         ├─ páginas Next (tienda nueva, /admin)
                                         └─ resto (fallback) → http://web.railway.internal:3000 (legacy)
```

- Next reenvía al legacy las cabeceras originales (incluida `X-Forwarded-For` de Railway) y añade `X-Forwarded-Host`; con `trust proxy 1` el legacy ve la IP real del cliente. El BFF del ERP la reenvía explícitamente.
- Lo que Next no implementa (`/registros`, `/taller-artesano`, `/api/*`, `/imagenes/*`, webhooks de Mercado Pago, `sw.js`) lo sigue respondiendo el legacy en el mismo dominio.

## Cambios de código ya preparados

| Commit | Dónde | Para qué | Requiere `main` antes del cambio |
|---|---|---|---|
| 0762944 | legacy | escucha en `::` (red privada IPv6); tope de 15 s al análisis IA del comprobante; CAPI con IP de `req.ip` y URL de `PUBLIC_SITE_URL` | **Sí** |
| 53b134b | Next | `railway.json`, `/healthz`, `proxyTimeout` 60 s, build sin acceso al legacy | se despliega con el servicio `tienda` |

**Por qué el tope de la IA:** crear un pedido espera a Gemini (hasta 3 modelos, sin límite). Next corta los reenvíos a los 60 s (antes 30 s); si se pasara, el cliente vería error con el pedido ya creado y podría pagar dos veces.

**Por qué importa el build sin legacy:** en Railway la red privada no existe durante el build. Verificado en local con el legacy apagado: el build pasa, la tienda no "hornea" errores y al volver el legacy muestra catálogo (59), fichas y sitemap (58 URLs) sin recompilar. Las fichas se generan en su primera visita; un producto inexistente muestra "No encontramos esta pieza" con `noindex` (HTTP 200, no 404).

## Pasos

### A. Antes (sin impacto para clientes)
1. [x] **Publicado en `main`** como 310a721 (23-dic-2026). `web` desplegado: `/health` 200, escucha en `::` (puertos 8080 de Railway y 3000) sin caer a IPv4.
2. [ ] En `web` → Variables: `PUBLIC_SITE_URL=https://artesanitas.lospilares.pe` (hoy no cambia nada: es el mismo dominio).
3. [ ] Bajar el TTL del registro DNS de `artesanitas` (en el proveedor DNS de lospilares.pe) a 300 s, al menos un día antes del cambio.

### B. Crear el servicio `tienda` (sin dominio propio todavía)
1. [x] New → GitHub Repo `pawils/Hub-Marcas-LPS`, rama **`pro-2027`** (pasa a `main` al cerrar la etapa).
2. [x] Root Directory `/apps/web`, región us-west2. Build/arranque/healthcheck/watch fijados directamente en el servicio (iguales a `apps/web/railway.json`; la ruta del archivo no se pudo fijar por API y no hace falta).
3. [x] Variables (`NEXT_PUBLIC_GA_ID` pendiente):
   | Variable | Valor |
   |---|---|
   | `LEGACY_API_URL` | `http://${{web.RAILWAY_PRIVATE_DOMAIN}}:3000` |
   | `SESSION_SECRET` | 48 bytes aleatorios: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` |
   | `NEGOCIO_SLUG` | `artesanitas` |
   | `NEXT_PUBLIC_META_PIXEL_ID` | `851775257895823` |
   | `NEXT_PUBLIC_GA_ID` | `G-…` cuando exista la propiedad GA4 (si se agrega después, **redeploy**: es de build) |
4. [x] Networking → **Generate Domain** → `https://tienda-production-f94d9f37.up.railway.app` (`*.up.railway.app`) solo para probar. Ahí el píxel y GA no se cargan (solo en el dominio real).
5. [x] Primer deploy `SUCCESS` con healthcheck `/healthz`.

Comprobado el 23-dic-2026 en el dominio temporal (solo lectura): catálogo real (59 productos), ficha, Rapunzel, talleres, inscripción, checkout, seguimiento, libro, `/registros`, `/taller-artesano`, `/admin/login`, API, imágenes, `sw.js`, robots, sitemap (57 URLs), 301; sin errores de consola, fotos sin fallos, carrito funciona, píxel/GA en modo prueba. Latencia: igual que el legacy en su propio `*.up.railway.app` (Next añade < 0,1 s); los ~1,2 s son del dominio temporal, no de Next.

### C. Validación con datos reales (dominio temporal)
Lee datos reales de producción a través del legacy. **No crear pedidos, inscripciones ni hojas de reclamación de prueba**; si se valida una escritura, que sea un pedido real del dueño y se anule después.
- [ ] Inicio: catálogo completo, filtros, buscador; fotos (incluidas las subidas desde el PIM).
- [ ] Ficha de 3 productos (stock, preventa, agotado); agregar al carrito; checkout muestra 100 % por defecto y el texto del saldo.
- [ ] `/rapunzel`, `/talleres`, `/inscripcion`, `/libro-de-reclamaciones` (pestaña Consultar), `/seguimiento` con un código real.
- [ ] `/registros` y `/taller-artesano` (legacy a través de Next) cargan y permiten iniciar sesión.
- [ ] `/admin/login` con un usuario del ERP; Pedidos, Inventario, PIM, BI cargan.
- [ ] Redirecciones: `/pedido.html`, `/artesanitas`, `/coleccion/rapunzel` → 301.
- [ ] Logs de `tienda` sin errores de conexión a `web.railway.internal` (si los hubiera: revisar que el commit 0762944 esté desplegado).

### D. Cambio (lo hace el dueño, en horario de poco tráfico)
1. [ ] `web` → Networking → quitar el dominio `artesanitas.lospilares.pe`.
2. [ ] `tienda` → Networking → Custom Domain `artesanitas.lospilares.pe` (puerto: el de la variable `PORT` de Railway).
3. [ ] Actualizar el CNAME en el DNS con el destino que muestra Railway; esperar el certificado (unos minutos).
4. [ ] Verificar en el dominio real:
   - [ ] Inicio y una ficha cargan desde Next (cabecera `x-nextjs-*` o el HTML nuevo).
   - [ ] Meta Pixel Helper: solo el píxel 851775257895823 (PageView, ViewContent, AddToCart…).
   - [ ] GA4 → Tiempo real (si ya hay `NEXT_PUBLIC_GA_ID`).
   - [ ] Primer pedido real: llega al ERP, comprobante visible, sin error en el cliente.
   - [ ] `/registros` y el portal de artesanos funcionan.

### E. Si algo falla (vuelta atrás, minutos)
1. Quitar el dominio de `tienda` y volver a ponerlo en `web` (puerto 3000).
2. Restaurar el CNAME anterior en el DNS (por eso el TTL bajo).
El legacy sigue igual que hoy: no hay migraciones ni cambios de datos en esta etapa.

### F. Después del cambio
- [ ] Unir `pro-2027` en `main` (con aprobación) y apuntar `tienda` a `main`. Lo pendiente del legacy en `pro-2027` es aditivo (un campo más en el listado de inscripciones, CI).
- [ ] Opcional: quitar el dominio `*.up.railway.app` de `web` para que el legacy solo se alcance a través de Next.
- [ ] Vigilar 1 semana: respuestas 429 del legacy (todas las llamadas internas de Next salen de una IP; el catálogo está en caché, así que son pocas), tiempos de creación de pedidos y logs de la IA.
