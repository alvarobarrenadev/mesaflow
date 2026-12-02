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
- Gate: **no superado**. Falta el despliegue real (001-T05), que requiere autorización: cuenta/proyecto Vercel Hobby, proyecto Neon Free PG 19 para el spike, push a GitHub y migración en Neon.
- Próxima acción: solicitar autorización (CP1).

## Spec activa

`001-deployment-spike` — fase local completada (T01–T04); T05 pendiente de autorización para recursos externos. Specs 002–011 pendientes.
