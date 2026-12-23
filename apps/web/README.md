# apps/web: Tienda + ERP (Next.js)

Nueva plataforma del Hub Marcas LPS. Consume la API Express legacy como **BFF**: el navegador nunca ve el JWT ni la URL interna del backend. Plan completo en [`docs/ARQUITECTURA_PRO_2027.md`](../../docs/ARQUITECTURA_PRO_2027.md).

## Rutas
- `src/app/(shop)/`: tienda pública (CSP estática, prerenderizable).
- `src/app/(erp)/admin/`: ERP. `login/` es público; `(panel)/` contiene los 8 módulos con sidebar (CSP con nonce y renderizado por request).

## Desarrollo local
1. Backend legacy en la raíz del repo, apuntando a la **BD de prueba** (`artesanitas_test`): `PORT=3000 node server/server.js`
2. `cp .env.example .env.local` y completar `SESSION_SECRET`.
3. `npm install` y luego `npm run dev` (puerto 3001).

## Reglas de seguridad del código
- Toda página, Server Action o Route Handler del ERP llama a `requireAuth()` (`src/lib/auth/dal.ts`). **El layout no protege a la página**: se renderizan en paralelo.
- Las llamadas al legacy pasan solo por `legacyFetch()` (`src/lib/legacy/client.ts`), con validación Zod de la respuesta.
- El token (`AuthContext.token`) nunca se pasa a un Client Component.
- Nada de secretos ni datos personales en logs, claves de caché o `cacheTag`.

## Comandos
| Comando | Qué hace |
|---|---|
| `npm run dev` | Desarrollo en `:3001` |
| `npm run build` y luego `npm start` | Build y servidor de producción |
| `npm run lint` / `npm run typecheck` / `npm test` | Calidad (también corren en CI) |
