# Arquitectura

Monorepo, dos aplicaciones, una base de datos. React SPA → HTTP JSON `/api/` → Django REST Framework → servicios transaccionales → PostgreSQL. Misma origin pública en desarrollo (proxy Vite) y producción. No WebSocket, microservicios, colas, cron, cache externo ni API de terceros.

## Estructura objetivo

```text
mesaflow/
  AGENTS.md  CLAUDE.md  README.md
  docs/  specs/  design/
  backend/
    manage.py  requirements.txt  .env.example
    config/ (env.py, settings base/local/test/prod, urls, wsgi)
    apps/ (accounts, restaurant, bookings, dashboard)
    tests/ (integration, concurrency)
  frontend/
    package.json  pnpm-lock.yaml  vite.config.ts
    src/ (api, components, features, layouts, pages, sass, types)
    tests/
  e2e/  .github/workflows/  .gitignore
```

Preferir cuatro apps sobre dividir cada modelo en microapp. `restaurant`: Table, Availability, Closure, RestaurantSettings; `bookings`: Booking, RecurringBooking, servicios de disponibilidad, creación, estados; `accounts`: auth/grupos; `dashboard`: consultas agregadas. Evitar duplicar servicios de dominio.

## Dependencias

Django: última versión estable obligatoria (fijada **6.1.4** el 02/12/2026; no 5.x ni prereleases; no degradar sin autorización). **Python 3.13** (3.13.18 local vía uv; Vercel 3.13), compatible con Django, DRF 3.18.3, psycopg 3.3.9 y pytest-django 4.14 (validado con la suite real). **PostgreSQL 19** nativo en desarrollo/test (Django 6.1 exige ≥15) y Neon PG 19 en demo (seleccionar 19 al crear el proyecto; por defecto Neon usa 18). React, Vite, TypeScript strict, React Router, TanStack Query, SCSS (sass, arquitectura 7-1 en `src/sass/` con alias Vite), FullCalendar (core/react/daygrid/timegrid/interaction), Chart.js (adaptador React opcional), lucide-react. No FullCalendar Premium. pnpm, **oxlint** (en lugar de ESLint, D19), Vitest + Testing Library, Pytest + pytest-django, Ruff y Playwright. Node 26 LTS. Instalar cada librería en la spec que la necesita. Pin/lock dependencies; no añadir librerías sin justificación.

## Capas backend

Views/serializers manejan HTTP, validación de forma y autorización. Servicios de dominio validan disponibilidad y cambios atómicos; modelos/migraciones garantizan constraints; consultas de lectura devuelven DTOs y agregados. Todas las vías de escritura incluidas comandos pasan por las mismas reglas; Django admin no permitirá modificar reservas/horarios directamente saltándose servicios. No señales para reglas críticas.

## Frontend

React Router y layout privado; TanStack Query para estado servidor, componentes/estado local para filtros, formularios y wizard. Cliente fetch compartido con credentials same-origin, CSRF, errores normalizados. Query keys incluyen filtros y rango; invalidar al mutar. No localStorage de sesión, PII ni reservas. Evitar refetch agresivo/polling; refresh manual + refetch al recuperar foco según necesidad. En spec 001 probar ruta SPA directa y API antes del catch-all. UI nunca fuente de verdad.

## Configuración

`DATABASE_URL` runtime; `DATABASE_DIRECT_URL` para migraciones si pooled endpoint; `SECRET_KEY`, `DJANGO_DEBUG`, `ALLOWED_HOSTS`, `CSRF_TRUSTED_ORIGINS`, settings module. Variables reales fuera de Git y fuera de VITE_*. `TIME_ZONE=Europe/Madrid`, `USE_TZ=True`. Prod DEBUG=False, cookies seguras y HTTPS. Vite API base relativa `/api`; proxy local hacia Django. PostgreSQL real en CI/test; no migrar al importar módulo ni por petición. Ver despliegue.
