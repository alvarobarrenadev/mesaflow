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
- Incidencias: PG 14 instalado inicialmente era incompatible con Django 6.1; el usuario instaló PG 19 (D21). `MAILERS` del scaffold generaba mail.E001; eliminado (D23).
- Gate: ver fase Neon.

### 02/12/2026 · 001-deployment-spike · fase Neon (T05 parcial)

- Neon Free: proyecto `mesaflow-spike` (PG 19, eu-central-1); URLs en `backend/.env.spike` (ignorado).
- `migrate` con URL directa y `DJANGO_SETTINGS_MODULE=config.settings.prod` → OK. Servidor `19.0`, `btree_gist 1.9`. Usuario temporal `spike_demo` (contraseña aleatoria, no registrada).
- Pooler (PgBouncer transacción): `select_for_update()` dentro de `atomic` bloquea entre conexiones (segunda espera 1,56 s con lock retenido 1,5 s) → mutex singleton de BR05 viable. 5 consultas secuenciales ≈144 ms desde WSL.
- Smoke HTTP Django local → Neon pooled: health 200 (0,25 s), login sin CSRF 403, login 200 (0,70 s), me 200, escritura 201 (0,38 s), solape 409 por constraint GiST en Neon, POST sin CSRF 403, lectura persistente, logout 204, me tras logout y cookie antigua 403. Sin trazas en log.
- Vercel: despliegue aplazado al final (011-T05) para no consumir recursos durante el desarrollo. `vercel.json` preparado; fallback SPA y entrypoint Django siguen sin verificar en Vercel, al igual que cookies Secure/HTTPS, cabeceras de proxy y cold start de función.
- Gate G001: **parcial**. Superado: sesión, CSRF, escritura PostgreSQL local y Neon, migración btree_gist en ambos, deep link SPA local, coste 0 €. Pendiente: verificación en Vercel (T22 en nube) en 011 antes de la entrega.
- Limpieza pendiente: el proyecto Neon `mesaflow-spike` contiene la tabla del spike; para la demo final crear proyecto/DB nueva o recrearla, nunca reutilizar el historial del spike (D20).

## Spec activa

`002-foundation` — en curso. 001 cerrada con gate parcial (verificación en Vercel aplazada a 011).
