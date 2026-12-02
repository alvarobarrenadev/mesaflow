# Despliegue gratuito

Objetivo 0 €/mes para proyecto personal no comercial. Vercel Hobby + Neon Free como primera opción. No comprar dominio, ni activar planes de pago, ni añadir tarjeta/upgrade automáticamente. Cuotas y elegibilidad cambian; verificar en cuentas reales. No se ha realizado despliegue desde esta especificación.

> Estrategia vigente desde el 02/12/2026 (D40): React en Vercel y Django en Render, con Neon. Los pasos están en el apartado 6. Los apartados 1 y 2 describen la opción inicial con Vercel Services, descartada.

## 1. Estrategia principal

Verificar en el spike que el runtime admite la versión de Python elegida y la última versión estable de Django fijada (6.1.3 a 26/11/2026). Si falla Vercel, probar fallback gratuito sin degradar Django.

Monorepo, Vercel Services (beta) con React/Vite en raíz pública y Django bajo `/api/*`. Configuración en `vercel.json` raíz con la clave `services` (docs vigentes 02/12/2026; ya no `experimentalServices`) y rewrites ordenados `/api/(.*)` → servicio `api`, resto → servicio `web`; Vercel conserva el prefijo `/api` al reenviar. Entrypoint Django en `backend/pyproject.toml` `[tool.vercel] entrypoint = "config.wsgi:application"`; Python por `backend/.python-version` (3.13); dependencias de `backend/requirements.txt`; `collectstatic` automático si existe `STATIC_ROOT`. Variable obligatoria en Vercel `DJANGO_SETTINGS_MODULE=config.settings.prod` (además de SECRET_KEY, DATABASE_URL pooled, ALLOWED_HOSTS, CSRF_TRUSTED_ORIGINS, TRUST_X_FORWARDED_PROTO y CLIENT_IP_META_KEY tras verificarlos). No documentado y a verificar en el despliegue: fallback SPA mediante rewrite del servicio `web` y detección Django con `entrypoint`; confirmar que Hobby permite la combinación y que Django conserva paths. API y SPA mismo origin, rewrites API antes de fallback SPA, static/assets reales antes de fallback; Django admin no es parte pública obligatoria. URL gratuita *.vercel.app.

Neon proyecto independiente de CRM con **PostgreSQL 19** (misma versión mayor que desarrollo), DB de demo; proyecto/branch separado para spike y preview si se utiliza. Dev/CI PostgreSQL local/efímero. Runtime `DATABASE_URL` pooled TLS, migración `DATABASE_DIRECT_URL` directa si procede; configurar conexiones cortas en serverless (`CONN_MAX_AGE=0`, revisar server-side cursors con pool transaccional), no conectar al importar módulo. Habilitar btree_gist en migración y confirmar permisos. No persistencia en FS de función.

## 2. Spike y prueba pública (spec 001)

1. Crear skeleton y verificar local con proxy Vite y PostgreSQL.
2. Comprobar cuota/eligibilidad Vercel Hobby y Neon Free. Solo tras autorización, crear recursos de spike sin gasto. Configurar secrets distintos por entorno.
3. Ejecutar migraciones explícitamente desde entorno autorizado con URL directa (nunca en cada request ni en cada preview build), crear usuario temporal por canal privado.
4. Desplegar y abrir una ruta SPA directa, GET health y csrf, POST login, GET me, escritura privada con CSRF, refresh y lectura persistente, logout, 401/403 al reusar cookie expirada. Probar POST sin CSRF y comprobar rechazo. Verificar cookies Secure/HttpOnly, HTTPS y origin. Medir cold start y reintento idempotente; probar DB constraints. Confirmar previews no escriben en demo. No dejar endpoints de spike expuestos.
5. Registrar plataforma, URLs autorizadas, comandos, resultados y límites; si falla, aplicar fallback. El gate requiere prueba real, no solo documentación.

## 3. Alternativa sin cambiar código de dominio

A) Vercel frontend + Render Free Django/Gunicorn, Neon Free. Rewrites externos de `/api/*` a Render (mismo origin visto por browser); comprobar host/proto, trusted origins exactos, cookies sin Domain y no caché API. Backend directo también exige permisos y CSRF. No permitir CORS abierto. Si proxy no funciona, usar B.

B) Un único Render Free web service: build React en mismo repositorio (Docker multi-stage o build script compatible con Node/Python), servir dist y assets desde Django/WhiteNoise, rutas `/api` antes del catch-all SPA, Gunicorn `config.wsgi:application` y `$PORT`, Neon DB. Conserva mismo origin y auth. Verificar build y refresh. Sin usar DB gratuita de Render de caducidad corta. Render Free suspende tras 15 min inactivo; 750 h/mes compartidas por workspace según docs consultadas. No garantizar dos servicios siempre activos ni hacer pings artificiales. No usar disco local como DB. Si ambos fallan en gratuito, conservar demo local reproducible y pedir decisión, no pagar ni rebajar integridad.

Preparación concreta del fallback (no aplicada hasta que se necesite): A) Render Web Service con root `backend/`, build `pip install -r requirements.txt gunicorn`, start `gunicorn config.wsgi:application --bind 0.0.0.0:$PORT`, mismas variables que Vercel (`DJANGO_SETTINGS_MODULE=config.settings.prod`), y en `vercel.json` sustituir el destino del servicio `api` por un rewrite externo `https://<servicio>.onrender.com/api/$1`. B) añadir WhiteNoise y catch-all SPA en Django solo si A falla. Gunicorn/WhiteNoise se fijarán en `requirements.txt` en ese momento, no antes.

## 4. Configuración y entrega

`DEBUG=False`, SECRET_KEY aleatoria, ALLOWED_HOSTS/CSRF_TRUSTED_ORIGINS limitados a dominios reales, DB TLS, cookies seguras, HTTPS; documentar proxy headers verificados. `Cache-Control: no-store` para auth, API con PII y disponibilidad dinámica. No registrar cuerpos. CORS innecesario mismo origin. No secretos en frontend ni URLs. `.env.example` con placeholders. Ejecutar `python manage.py migrate` con DB correcta, `check --deploy`, seed demo idempotente explícito (solo sintéticos), build frontend y smoke. No compartir credenciales en Git. Evitar migraciones destructivas sin backup y autorización. Rollback aplicación no revierte DB: migraciones compatibles y plan manual. Exportar backup si necesario, no compartir dumps PII. Vigilar cuotas desde paneles gratuitos; sin automations de coste. No prometer SLA ni gratis para siempre.

## 5. Referencias oficiales (consultadas 26/11/2026)

- Django en Vercel: https://vercel.com/changelog/zero-configuration-django-support
- Python runtime: https://vercel.com/docs/functions/runtimes/python
- Vercel Services: https://vercel.com/docs/services
- Estado beta: https://vercel.com/blog/vercel-services-run-full-stack-on-vercel
- Rewrites: https://vercel.com/docs/routing/rewrites
- Límites Vercel: https://vercel.com/docs/limits
- Neon Free (anuncio 1 GB por proyecto): https://neon.com/blog/neon-free-plan-1-gb-per-project
- Neon plan y conexión: https://neon.com/docs/introduction/plans y https://neon.com/docs/connect/connection-pooling (revalidar URLs y condiciones en spec 001).
- Render Free: https://render.com/docs/free

No fijar una configuración beta concreta hasta consultar documentación actual. El objetivo es demostrar viabilidad sin comprometer el presupuesto de clase.

## 6. Publicación de la demo paso a paso

Los comandos se ejecutan desde la raíz del repositorio. No pegues las URLs de Neon ni las claves en Git.

**Neon**

1. Se reutiliza el proyecto Neon del spike (PostgreSQL 19, eu-central-1) con una base nueva, `mesaflow_demo`. La base `mesaflow` conserva tablas e historial del spike y no se usa (D20).
2. Crea la base y guarda sus URLs en `backend/.env.demo` (ignorado por Git), a partir de `backend/.env.spike`:

```bash
cd backend
(umask 077; sed 's#/mesaflow?#/mesaflow_demo?#' .env.spike > .env.demo)
psql "$(grep '^DATABASE_DIRECT_URL=' .env.spike | cut -d= -f2-)" -c 'CREATE DATABASE mesaflow_demo'
```

3. Con la URL directa, migra, crea tu cuenta y carga la demo:

```bash
export DATABASE_URL="$(grep '^DATABASE_DIRECT_URL=' .env.demo | cut -d= -f2-)"
.venv/bin/python manage.py migrate
.venv/bin/python manage.py create_staff TU_USUARIO --email TU_EMAIL --first-name NOMBRE --last-name APELLIDOS --admin
.venv/bin/python manage.py seed_demo --bookings
unset DATABASE_URL
cd ..
```

**Render (Django)**

Configuración en `render.yaml`: plan gratuito, Frankfurt, Gunicorn. Render genera `SECRET_KEY` y solo pide `DATABASE_URL`.

4. Entra en https://dashboard.render.com con GitHub, pulsa "New > Blueprint" y elige el repositorio `mesaflow`.
5. Copia la URL pooled al portapapeles y pégala como `DATABASE_URL`. Comprueba que el plan es "Free" y aplica. Si pide una tarjeta, detente:

```bash
grep '^DATABASE_URL=' backend/.env.demo | cut -d= -f2- | tr -d '\n' | clip.exe
```

6. Cuando esté "Live", anota la URL `https://….onrender.com`. Si no es `mesaflow-casaoliva-api.onrender.com`, corrige el destino en `frontend/vercel.json`.

**Vercel (React)**

7. En https://vercel.com/new importa `mesaflow` con: Project Name `mesaflow-casaoliva`, Root Directory `frontend`, Framework Preset "Vite", sin variables de entorno.
8. Si el dominio no es `mesaflow-casaoliva.vercel.app`, corrige `CSRF_TRUSTED_ORIGINS` en `render.yaml`.

**Comprobación (T22)**

9. Sustituye el dominio de Vercel y ejecuta:

```bash
URL=https://DOMINIO
curl -sS -w '\n%{http_code} %{time_total}s\n' $URL/api/health/
curl -sSI $URL/panel/reservas
curl -sSI $URL/api/auth/csrf/ -X GET
curl -sS -w '\n%{http_code}\n' -X POST -H 'Content-Type: application/json' -d '{}' $URL/api/auth/login/
```

Resultado esperado: 200 en `health`; 200 con HTML y `content-security-policy` en la ruta de la SPA; cookie CSRF `Secure` y `HttpOnly`; 403 en el login sin CSRF.

10. En el navegador: abre `/panel/reservas` directamente, inicia sesión, crea una reserva, recarga, comprueba que sigue ahí y cierra sesión. Repite la lectura tras 20 minutos sin uso y anota el arranque en frío.
11. Anota los resultados en `progress.md`.

**Límites conocidos**

- Render Free se suspende tras 15 minutos sin tráfico y tarda cerca de un minuto en volver. La primera visita puede fallar si el proxy agota su espera; basta con recargar.
- Las migraciones no son automáticas: se ejecutan como en el paso 3 antes de subir cambios de modelos.
- `TRUST_X_FORWARDED_PROTO` y `CLIENT_IP_META_KEY` quedan sin definir: detrás de dos proxies la IP no es fiable. El límite de intentos funciona por usuario en el login y global en las reservas públicas.
- Sin `healthCheckPath`: `/api/health/` consulta la base y mantendría activo Neon.
