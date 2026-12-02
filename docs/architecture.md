# Arquitectura

Monorepo, dos aplicaciones, una base de datos. React SPA → HTTP JSON `/api/` → Django REST Framework → servicios transaccionales → PostgreSQL. Misma origin pública en desarrollo (proxy Vite) y producción. No WebSocket, microservicios, colas, cron, cache externo ni API de terceros.

## Estructura objetivo

```text
mesaflow/
  AGENTS.md  CLAUDE.md  README.md
  docs/  specs/  design/
  backend/
    manage.py  requirements.txt  .env.example
    config/ (settings base/local/prod, urls, wsgi)
    apps/ (accounts, restaurant, bookings, dashboard)
    tests/ (integration, concurrency)
  frontend/
    package.json  pnpm-lock.yaml  vite.config.ts
    src/ (api, components, features, layouts, pages, styles, types)
    tests/
  e2e/  .github/workflows/  .gitignore
```

Preferir cuatro apps sobre dividir cada modelo en microapp. `restaurant`: Table, Availability, Closure, RestaurantSettings; `bookings`: Booking, RecurringBooking, servicios de disponibilidad, creación, estados; `accounts`: auth/grupos; `dashboard`: consultas agregadas. Evitar duplicar servicios de dominio.

## Dependencias

Django: última versión estable obligatoria (6.1.3 a 26/11/2026; verificar al inicializar; no 5.x ni prereleases). Python 3.12 preferido, o superior si es compatible con Django, DRF, psycopg 3 y el runtime de despliegue. Verificar y fijar versiones en spec 001; no degradar Django sin autorización. PostgreSQL local (Docker Compose o instalación existente) y Neon en demo. React, Vite, TypeScript strict, React Router, TanStack Query, SCSS (sass), FullCalendar (core/react/daygrid/timegrid/interaction), Chart.js (adaptador React opcional), lucide-react. No FullCalendar Premium. pnpm, ESLint, Vitest + Testing Library, Pytest + pytest-django y Playwright. Node LTS compatible con Vite. Pin/lock dependencies; no añadir librerías sin justificación.

## Capas backend

Views/serializers manejan HTTP, validación de forma y autorización. Servicios de dominio validan disponibilidad y cambios atómicos; modelos/migraciones garantizan constraints; consultas de lectura devuelven DTOs y agregados. Todas las vías de escritura incluidas comandos pasan por las mismas reglas; Django admin no permitirá modificar reservas/horarios directamente saltándose servicios. No señales para reglas críticas.

## Frontend

React Router y layout privado; TanStack Query para estado servidor, componentes/estado local para filtros, formularios y wizard. Cliente fetch compartido con credentials same-origin, CSRF, errores normalizados. Query keys incluyen filtros y rango; invalidar al mutar. No localStorage de sesión, PII ni reservas. Evitar refetch agresivo/polling; refresh manual + refetch al recuperar foco según necesidad. En spec 001 probar ruta SPA directa y API antes del catch-all. UI nunca fuente de verdad.

## Configuración

`DATABASE_URL` runtime; `DATABASE_DIRECT_URL` para migraciones si pooled endpoint; `SECRET_KEY`, `DJANGO_DEBUG`, `ALLOWED_HOSTS`, `CSRF_TRUSTED_ORIGINS`, settings module. Variables reales fuera de Git y fuera de VITE_*. `TIME_ZONE=Europe/Madrid`, `USE_TZ=True`. Prod DEBUG=False, cookies seguras y HTTPS. Vite API base relativa `/api`; proxy local hacia Django. PostgreSQL real en CI/test; no migrar al importar módulo ni por petición. Ver despliegue.
