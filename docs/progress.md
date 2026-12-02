# Progreso

## Estado inicial — 26/11/2026

- Especificaciones redactadas; alcance y arquitectura acordados en conversación.
- Diseño final incluido como referencia; inspección estática del HTML y ZIP, no auditoría interactiva completa.
- Requisitos académicos de la página 5 incorporados en product.md; no se adjunta PDF.
- Documentación pública de hosting consultada; Vercel Services beta. No cuentas, credenciales ni despliegue real utilizados.
- Código de producción: no iniciado. Tests: no ejecutados. Spec 001: pendiente. Ninguna fase de implementación aprobada.

## Registro de fase (rellenar por Claude Code)

Fecha / fase / requisitos / cambios / comandos exactos / resultados reales / incidencias / decisiones / estado del gate / próxima acción. No registrar secretos o PII.

### 02/12/2026 · 001-deployment-spike · fase local (T01–T04)

- Requisitos: R17, R18 (G001/T22).
- Entorno: Python 3.13.18 (uv, espacio de usuario), PostgreSQL 19.0 nativo (socket peer, rol `alvaro` CREATEDB, DB `mesaflow`), Node 26.13, pnpm 12.23. Git inicializado en `main`; autor/committer verificados.
- Cambios: dependencias fijadas (D17), settings base/local/test/prod con `.env` local y fallo seguro en prod, `health`, auth csrf/login/me/logout con errores normalizados, app temporal `spike` (btree_gist + ExclusionConstraint), página spike React, TS strict, alias SCSS, proxy Vite, `vercel.json` (services).
- Comandos y resultados reales:
  - `python manage.py migrate` → OK en PG 19.0; `pg_extension` muestra `btree_gist 1.9`.
  - `pytest` → 11 passed (health, CSRF ausente/inválido, credenciales genéricas, sesión+me+logout, cookie antigua rechazada, anónimo sin acceso, escritura persistente, solape 409 y adyacente permitido, constraint GiST ante insert directo, errores normalizados).
  - `ruff check` / `ruff format --check` → OK. `pnpm lint` → 0 warnings/errors. `pnpm build` (tsc -b + vite) → OK.
  - Smoke manual same-origin vía `vite preview` (4173) → Django (8000): deep link `/panel/spike/deep` 200 HTML; health ok; login sin CSRF 403; login 200 con `sessionid`/`csrftoken` HttpOnly, SameSite=Lax, sesión 8 h; me 200; escritura 201 con offset +01:00; solape 409; POST sin CSRF 403; lectura persistente; logout 204; me tras logout y cookie antigua 403.
  - `check --deploy` (prod, variables simuladas) → solo W004/W008, excepciones documentadas (D23).
  - Settings: prod sin SECRET_KEY o sin ALLOWED_HOSTS → ImproperlyConfigured; test con host remoto → ImproperlyConfigured.
- Incidencias: PG 14 instalado inicialmente era incompatible con Django 6.1; se sustituyó por PG 19 (D21). `MAILERS` del scaffold generaba mail.E001; eliminado (D23).
- Gate: ver fase Neon.

### 02/12/2026 · 001-deployment-spike · fase Neon (T05 parcial)

- Neon Free: proyecto `mesaflow-spike` (PG 19, eu-central-1); URLs en `backend/.env.spike` (ignorado).
- `migrate` con URL directa y `DJANGO_SETTINGS_MODULE=config.settings.prod` → OK. Servidor `19.0`, `btree_gist 1.9`. Usuario temporal `spike_demo` (contraseña aleatoria, no registrada).
- Pooler (PgBouncer transacción): `select_for_update()` dentro de `atomic` bloquea entre conexiones (segunda espera 1,56 s con lock retenido 1,5 s) → mutex singleton de BR05 viable. 5 consultas secuenciales ≈144 ms desde WSL.
- Smoke HTTP Django local → Neon pooled: health 200 (0,25 s), login sin CSRF 403, login 200 (0,70 s), me 200, escritura 201 (0,38 s), solape 409 por constraint GiST en Neon, POST sin CSRF 403, lectura persistente, logout 204, me tras logout y cookie antigua 403. Sin trazas en log.
- Vercel: despliegue aplazado al final (011-T05) para no consumir recursos durante el desarrollo. `vercel.json` preparado; fallback SPA y entrypoint Django siguen sin verificar en Vercel, al igual que cookies Secure/HTTPS, cabeceras de proxy y cold start de función.
- Gate G001: **parcial**. Superado: sesión, CSRF, escritura PostgreSQL local y Neon, migración btree_gist en ambos, deep link SPA local, coste 0 €. Pendiente: verificación en Vercel (T22 en nube) en 011 antes de la entrega.
- Limpieza pendiente: el proyecto Neon `mesaflow-spike` contiene la tabla del spike; para la demo final crear proyecto/DB nueva o recrearla, nunca reutilizar el historial del spike (D20).

### 02/12/2026 · 002-foundation

- Requisitos: R01, R18 (AC01; T01–T02).
- Backend: app `spike` y sus migraciones eliminadas; DB local recreada (`dropdb`/`createdb`) y `migrate` desde cero sin rastro del spike en `showmigrations`. Grupos `staff_restaurant` y `restaurant_admin` por migración de datos; permisos `IsRestaurantStaff` (por defecto en DRF) e `IsRestaurantAdmin`; usuario sin grupo o inactivo recibe el mismo 401 genérico en login y 403 en `me`; admin de Django solo para superusuarios; comando `create_staff` (contraseña por variable de entorno o interactiva, validadores de Django, sin contraseñas por defecto); 404/500 JSON bajo `/api/`.
- Frontend: cliente `fetch` same-origin con token CSRF en memoria (reintento único ante `csrf_failed`) y `ApiError` normalizado; React Router (`/login`, `/panel` protegido, `/` → `/login`, 404); TanStack Query para la sesión, logout que vacía la caché; layout privado según diseño (sidebar 260 px, off-canvas por debajo de 860 px con overlay y Escape, topbar sticky); login con usuario, mostrar contraseña y error genérico; página "Sin acceso" para cuenta sin rol; tokens SCSS y fuentes locales.
- Dependencias añadidas: react-router 8.5.3, @tanstack/react-query 5.108.4, lucide-react 1.85.0; dev: vitest 5.1.2, jsdom 31.0.1, @testing-library/react 16.3.3, user-event 14.6.13, jest-dom 8.0.0, @playwright/test 1.65.1.
- Comandos y resultados reales:
  - `pytest` → 19 passed (health; cookie CSRF; login por rol; errores genéricos para contraseña errónea, usuario inexistente, sin grupo e inactivo; `me` con y sin rol; rol retirado a mitad de sesión → 403; logout invalida sesión y cookie antigua; sesión persistente; rotación de clave de sesión y de CSRF en login; POST sin CSRF o con token inválido → 403 `csrf_failed`; sesión expirada → 403 `not_authenticated`; validación; 404 JSON; admin restringido; `create_staff`).
  - `ruff check`, `ruff format --check`, `manage.py check`, `makemigrations --check --dry-run` → OK.
  - `pnpm lint` → 0 avisos. `pnpm build` → OK. `pnpm test` → 15 passed (cliente HTTP: CSRF previo a escrituras, reintento único, errores normalizados, red caída; flujo: redirección de anónimo, `/` → login, error genérico, mostrar contraseña, login con CSRF y retorno a la ruta pedida, logout con caché vacía, recarga con sesión, `/login` con sesión, cuenta sin rol, 404 privado).
  - `pnpm test:e2e` (Chromium, Django 8010 + `vite preview` 4174, DB `mesaflow_e2e`) → 3 passed: ruta privada → login, error genérico, login, cookie `sessionid` HttpOnly/SameSite=Lax, recarga mantiene sesión, logout, `/panel` vuelve a login y `me` 403; login sin CSRF 403 `csrf_failed`; móvil 390 px con menú off-canvas que se cierra con Escape y devuelve el foco.
  - Revisión visual con capturas 1440 y 390 px frente al diseño de referencia (login y shell).
- CI: `.github/workflows/ci.yml` (PostgreSQL 19 como servicio, backend, frontend y E2E). **No ejecutado en GitHub** (sin push); sus pasos se han ejecutado en local con los resultados anteriores.
- Decisiones: D25–D27. Pendiente de integración: rate limit de login (004, D26), edición de perfil propio (009, D25).
- Gate 002: **superado** en local (AC01).

### 02/12/2026 · 003-restaurant-configuration

- Requisitos: R09, R10 (G003; T24). Solo persistencia, validación estructural y servicios; sin API de mutación hasta integrar la protección de reservas.
- Cambios: app `restaurant` con `RestaurantSettings` (singleton pk=1), `Table`, `Availability` y `Closure`, con constraints en DB; migración de datos con settings y 14 turnos; `services.py` (`lock_restaurant`, `service_windows`, `validate_schedule`, `active_capacity`); comando `seed_demo`. Cuentas mediante `create_staff`, sin contraseñas por defecto. Contacto ficticio con email en dominio reservado `.example`.
- Comandos y resultados reales:
  - DB temporal vacía: `migrate` → OK; `seed_demo` → 12 creadas, 44 plazas; segunda ejecución → 0 creadas, 12 existentes, 44 plazas; `migrate restaurant zero` y `migrate restaurant` → OK. DB temporal eliminada.
  - `pytest` → 41 passed (22 nuevos). `ruff check`, `manage.py check`, `makemigrations --check` → OK.
  - Regresión: `pnpm lint` sin avisos, `pnpm test` 15 passed, `pnpm test:e2e` 3 passed.
- Pendiente de integración: T07 y T15 requieren reservas (004); AC09 se verifica tras 004/009.
- Gate G003: **superado** en local.

### 02/12/2026 · 004-booking-engine

- Requisitos: R02, R03, R04, R07, R08, R18 (AC02–AC05, AC11 en backend).
- Cambios: app `bookings` (`Booking` con constraint GiST parcial `booking_no_overlap`, `IdempotencyRecord`), servicios con mutex común, disponibilidad, asignación, edición con versión y transiciones; API pública y de personal; API de mesas, horarios y cierres con protección de reservas activas; rate limit en DB para login y reserva pública; comando `purge_rate_limits`; reloj controlable `apps.core.clock`.
- Comandos y resultados reales:
  - `pytest` → 201 passed (160 nuevos): T03–T08, matriz completa de transiciones T14, T13, T15, T17 y T23, más límites horarios y DST.
  - Concurrencia con conexiones PostgreSQL independientes (T09, T10, misma clave en paralelo, cierre frente a reserva): `pytest tests/test_booking_concurrency.py` 10 ejecuciones seguidas → 4 passed en todas.
  - DB temporal vacía: `migrate`, `seed_demo`, reversión de `bookings` y `core` y nueva aplicación → OK; constraint presente. DB eliminada.
  - `ruff check`, `ruff format --check`, `makemigrations --check` → OK. `pnpm test:e2e` → 3 passed.
- Integrado: T07, T15 (pendientes de 003) y rate limit de login (D26).
- Decisiones: D28–D31. Pendiente de integración: AC09 en interfaz (009); T20 y T19 (007); series (006).
- Gate 004: **superado** en local.

### 02/12/2026 · 005-calendar-reservations

- Requisitos: R05, R07, R08, R14 (AC05, AC08, AC13).
- Cambios: API de listado paginado con búsqueda y filtros, y de calendario por rango (máximo 42 días) con periodos cerrados. Interfaz: panel lateral de alta, detalle y edición con `<dialog>` nativo, acciones de estado con confirmación, aviso de cambios sin guardar, idempotencia por intento y versión congelada al abrir el formulario; listado; calendario día/semana/mes con filtros y alta desde una hora.
- Dependencias: @fullcalendar/react 7.1.5, temporal-polyfill 1.0.9.
- Comandos y resultados reales:
  - `pytest` → 212 passed (11 nuevos, T18: orden, paginación, búsqueda, filtros, rango semiabierto, turnos, cierres, número de consultas acotado, permisos).
  - `pnpm lint` sin avisos; `pnpm test` → 19 passed; `pnpm build` → OK.
  - `pnpm test:e2e` → 5 passed: alta manual, edición, búsqueda, calendario en las tres vistas, cancelación y alta desde el calendario, además de los de autenticación.
  - Comprobación en navegador a 1440 y 390 px: clic en una hora de las vistas semana y día prellena fecha y hora; sin desbordamiento horizontal. Corregidos colores de estado, color de cierres, título semanal y aviso persistente.
- Decisiones: D32–D33. Pendiente de integración: sección de recurrencia y datos de serie (006).
- Gate 005: **superado** en local.

### 02/12/2026 · 006-recurring-bookings

- Requisitos: R06 (AC06, AC07).
- Cambios: modelo `RecurringBooking`, `series` y `occurrence_index` en `Booking`, idempotencia con reserva o serie (exactamente una) y constraints en DB; `POST /api/bookings/recurring/preview/` y `POST /api/bookings/recurring/`, atómico y con el mutex común; búsqueda por referencia de serie. Interfaz: recurrencia en el alta con comprobación automática de fechas, confirmación bloqueada si hay conflicto, referencias tras crear, datos de serie en el detalle y distintivo en el listado.
- Comandos y resultados reales:
  - `pytest` → 234 passed (22 nuevos): T11 con cambio de hora del 28/03/2027 (misma hora local, distinto offset), T12 con conflicto en la tercera fecha, fallo a mitad de escritura revertido por completo, mesa automática y fija, límites 2–8 y 90 días, repetición idempotente, edición y cancelación individual, permisos y CSRF.
  - Carreras con conexiones independientes (serie frente a reserva individual, dos series, y las de 004): 10 ejecuciones seguidas → 6 passed en todas.
  - DB temporal vacía: `migrate`, reversión a `bookings 0001` y nueva aplicación → OK. DB eliminada. Migración aplicada en la DB local de desarrollo.
  - `ruff check`, `ruff format --check`, `makemigrations --check` → OK. `pnpm lint` sin avisos; `pnpm test` → 20 passed; `pnpm build` → OK; `pnpm test:e2e` → 6 passed, dos ejecuciones seguidas.
  - Revisión visual con capturas a 1280 px del formulario con conflicto y del listado. Sin revisión específica en móvil (pendiente de 011).
- Decisión: D34.
- Gate 006: **superado** en local.

### 02/12/2026 · 007-public-booking

- Requisitos: R02, R03, R13, R18 (AC10, AC11, AC16).
- Cambios: `GET /api/public/restaurant/`; portal en `/` y `/reservar` con tres pasos, horas reales por turno, máximo 6 comensales y 30 días, aviso de demostración, foco en cada paso y datos solo en memoria; enlace al portal desde el panel. Clave de idempotencia compartida con el formulario del panel (`useIdempotencyKey`).
- Comandos y resultados reales:
  - `pytest` → 235 passed (T02, T13, T17 y T23 públicos ya cubiertos en 004 y reejecutados; nuevo: contacto público).
  - `pnpm lint` sin avisos; `pnpm test` → 23 passed; `pnpm build` → OK.
  - `pnpm test:e2e` → 8 passed: T19 (reserva desde el móvil con doble clic, referencia, una sola fila en el panel, nada en URL ni almacenamiento, recarga sin datos) y T20 (la última mesa se ocupa entre la selección y la confirmación: vuelta al paso 1, hora deshabilitada y datos conservados).
  - Capturas revisadas a 390 y 1280 px; sin desbordamiento horizontal a 390 px.
- Decisión: D35.
- Gate 007: **superado** en local.

### 02/12/2026 · 008-floor-plan

- Requisitos: R12 (G008).
- Cambios: `GET /api/tables/status/` con estado por mesa (BR11), contadores, reserva actual, próximas y en curso vencidas. `table_states` y `count_states` quedan como función única para el dashboard. Interfaz: plano por zonas con sillas según capacidad, fecha, hora y "Ahora" (se actualiza cada minuto), filtro, leyenda con contadores, detalle de mesa y alta con mesa, fecha y hora preseleccionadas.
- Comandos y resultados reales:
  - `pytest` → 254 passed (19 nuevos): fin exacto semiabierto, los seis estados de reserva, desactivadas, filtro de zona, cerrado, vencidas, cero mesas, consultas acotadas y permisos.
  - `pnpm lint` sin avisos; `pnpm test` → 23 passed; `pnpm build` → OK; `pnpm test:e2e` → 9 passed (nuevo: reservar M12 desde el plano, verla reservada y libre en el fin exacto).
  - Capturas revisadas a 390 y 1280 px; sin desbordamiento horizontal a 390 y 768 px. Corregido: un cambio de fecha anterior a la primera carga se perdía.
- Pendiente de integración: AC12 completo con 010.
- Decisión: D36.
- Gate 008: **superado** en local.

### 02/12/2026 · 009-restaurant-admin

- Requisitos: R09, R10, R15 (AC09, AC14).
- Cambios: `GET/PATCH /api/settings/` y `PATCH /api/auth/me/`; validadores compartidos en `apps.core.serializers`. Interfaz de mesas, horarios, cierres, contacto y perfil; los conflictos 409 muestran las referencias con enlace a la reserva; el personal de sala lo ve en solo lectura.
- Comandos y resultados reales:
  - `pytest` → 271 passed (17 nuevos): contacto y reflejo en el portal, datos fijos rechazados, personal 403, perfil propio sin campos protegidos. T15 y T17 reejecutados.
  - `pnpm lint` sin avisos; `pnpm test` → 23 passed; `pnpm build` → OK.
  - `pnpm test:e2e` → 12 passed (3 nuevos): AC09 completo (cierre y desactivación bloqueados con referencia, se cancela la reserva y ambos se guardan), error de turno en línea y AC14 con portal y personal en solo lectura.
  - Capturas revisadas de las tres pantallas a 1280 px y de horarios a 390 px; sin desbordamiento horizontal a 390 px. Corregido: el aviso de conflicto quedaba fuera de la vista y las horas se partían en móvil.
- Integrado: AC09 (pendiente desde 003 y 004) y perfil propio (D25).
- Decisión: D37.
- Gate 009: **superado** en local.

### 02/12/2026 · 010-dashboard

- Requisitos: R11, R12 (AC12).
- Cambios: `GET /api/dashboard/` con BR12 sobre la función de estado de 008; página con indicadores, gráfico por hora de inicio (Chart.js) y tabla equivalente, estado de mesas, turnos, próximas reservas y accesos a calendario y plano. Se actualiza cada minuto en "Ahora" y tras cualquier cambio. Sustituye la página provisional.
- Dependencia: chart.js 4.6.2, sin envoltorio de React; la página se carga en diferido.
- Comandos y resultados reales:
  - `pytest` → 283 passed (12 nuevos, T16): contadores iguales a los del plano en seis instantes, fin exacto, terminales, cero mesas activas, reservas fuera de turno, día cerrado y consultas acotadas.
  - `pnpm lint` sin avisos; `pnpm test` → 23 passed; `pnpm build` → OK; `pnpm test:e2e` → 13 passed, cinco ejecuciones completas. Una ejecución anterior falló al arrancar el servidor: la comprobación de la base en `start-backend.sh` podía dar un falso negativo por `pipefail`; causa probable, corregida.
  - Capturas revisadas a 390 y 1280 px; sin desbordamiento horizontal a 390 y 768 px.
- Decisión: D38.
- Gate 010: **superado** en local.

### 02/12/2026 · 011-final-validation · fase local (T01–T04)

- Requisitos: R01–R18.
- Cambios: `seed_demo --bookings`, CSP y cabeceras de la SPA, auditoría E2E de accesibilidad, recorte y CSP, README con guía de demostración y pasos de despliegue. Retirado el README de plantilla de Vite.
- Comandos y resultados reales:
  - `pytest` → 284 passed. `tests/test_booking_concurrency.py`, 5 ejecuciones seguidas → 4 passed en todas. `ruff check`, `ruff format --check` y `makemigrations --check` → OK.
  - `pnpm lint` sin avisos; `pnpm test` → 23 passed; `pnpm build` (tsc y Vite) → OK, también sin `vercel.json` accesible.
  - `pnpm test:e2e` → 15 passed. T21: portal, login y las siete páginas del panel sin recorte a 390, 640 (equivale a 1280 con zoom al 200 %), 768 y 1440 px; axe WCAG A/AA sin incidencias; sin violaciones de CSP; formulario de reserva con foco contenido y devuelto al cerrar.
  - Corregido: contraste del rótulo de la barra lateral y nombre accesible de las mesas del plano, que no contenía el texto visible.
  - T24 en una base temporal vacía: `migrate` → OK; `seed_demo --bookings` → 12 mesas, 60 reservas; segunda ejecución → 0 y 0; constraint `booking_no_overlap` presente. Base eliminada.
  - `check --deploy` con settings de producción y variables simuladas → solo W004 y W008 (D23).
  - `pnpm audit` y `pip-audit` sin vulnerabilidades conocidas. Historial de Git sin secretos reales; `.env` y `.env.spike` ignorados.
- Axe detecta solo parte de los criterios WCAG; no equivale a una certificación. No se ha probado con lector de pantalla.
- Trazabilidad:

| Criterio | Evidencia automatizada | Estado |
|---|---|---|
| AC01 | `test_auth.py`, `auth.spec.ts` | Local |
| AC02 | `test_booking_engine.py` | Local |
| AC03 | `test_booking_concurrency.py` | Local |
| AC04 | `test_booking_engine.py` | Local |
| AC05 | `test_booking_api.py`, `bookings.spec.ts` | Local |
| AC06, AC07 | `test_recurring.py`, `bookings.spec.ts` | Local |
| AC08, AC13 | `test_booking_reads.py`, `bookings.spec.ts` | Local |
| AC09 | `test_booking_api.py`, `admin.spec.ts` | Local |
| AC10, AC11 | `test_booking_api.py`, `test_booking_concurrency.py`, `portal.spec.ts` | Local |
| AC12 | `test_dashboard.py`, `test_floor_plan.py`, `dashboard.spec.ts` | Local |
| AC14 | `test_restaurant.py`, `admin.spec.ts` | Local |
| AC15 | `quality.spec.ts`, `auth.spec.ts`, `portal.spec.ts` | Local |
| AC16 | `test_auth.py`, `test_booking_api.py` | Local |
| AC17 | T24 en local; T22 en la nube | **Pendiente de despliegue** |

- Requisitos académicos: calendario de disponibilidad (AC02, AC08), evitar solapamientos (AC03, AC04) y reservas recurrentes (AC06, AC07), cubiertos. Extra: panel de gestión.
- Pendiente: T22 en la nube (pasos en `deployment.md`, apartado 6).
- Primera ejecución de la CI en GitHub (`d6c1275`): backend y frontend superados; E2E con 2 fallos de 15. Uno era real: sin reservas, el calendario no se podía desplazar con teclado. El otro era de la prueba del plano, que escribía antes de terminar la navegación. Corregidos y reproducidos en local; `pnpm test:e2e` → 16 passed con base vacía y con la habitual. Confirmado en GitHub (`388642e`): backend, frontend y E2E superados.
- El panel de reserva se cierra al pulsar fuera, con aviso si hay cambios sin guardar.
- Decisión: D39.
- Gate 011: **parcial**. Local superado; falta AC17.

### 02/12/2026 · 011-final-validation · despliegue (T05)

- Publicado: React en `https://mesaflow-casaoliva.vercel.app`, Django en `https://mesaflow-casaoliva-api.onrender.com` (Render Free, Frankfurt) y Neon `mesaflow_demo`. Coste 0 €. Estrategia D40.
- Base de la demo: 24 migraciones, 12 mesas, 60 reservas ficticias, constraint `booking_no_overlap` presente y una cuenta de administración.
- CI en GitHub con el código desplegado (`8378a94`): backend, frontend y E2E superados.
- Smoke T22 con `curl`, sin escribir datos:
  - `health` 200 con base de datos, 0,19–0,25 s a través de Vercel con el servicio activo.
  - Ruta directa `/panel/reservas` 200 con HTML, CSP, `nosniff`, `X-Frame-Options: DENY` y HSTS; HTTP redirige a HTTPS (308).
  - Cookie CSRF `Secure`, `HttpOnly`, `SameSite=Lax`; API con `no-store` y sin caché de Vercel (`MISS`).
  - Login sin CSRF 403; con CSRF y origen propio llega a la validación (400 con cuerpo vacío); con origen ajeno 403.
  - Anónimo en `me`, reservas, dashboard y configuración: 403. Disponibilidad pública 200. 404 en JSON sin trazas.
- Comprobado a mano en la demo: inicio de sesión que se mantiene al recargar, reserva creada que sigue ahí al recargar y cierre de sesión.
- Favicon, icono táctil e imagen para compartir publicados; CI superada con `cf23577`.
- Pendiente: medir el arranque en frío y comprobar la persistencia después.

## Spec activa

`011-final-validation` — parte local terminada; pendiente el despliegue (T05) y, con él, el cierre de T06 y del gate de 001. 002 a 010 cerradas.
