# Registro de decisiones

| ID | Decisión | Motivo |
|---|---|---|
| D01 | Casa Oliva fijo, no multi-tenant ni personalización marca | Usuario descartó complejidad extra |
| D02 | React/Vite/TS/SCSS + Django/DRF/PG | Acuerdo arquitectura, portfolio |
| D03 | Vercel+Neon, fallback Render; spike previo | Usuario no quiere pagar |
| D04 | Seed 8 interior + 4 terraza, 44 plazas, ocupado azul | ZIP final difiere briefing 10+2 y rojo; adoptar diseño final |
| D05 | Horarios briefing 13–16:30 y 20–23:30 mar–dom | ZIP final 16:00 y domingo sin cena; prevalece acuerdo previo |
| D06 | Contacto editable, marca/zonas fijas, aforo derivado | Reducir alcance manteniendo configuración útil |
| D07 | Singleton lock + GiST parcial, PG real | Priorizar integridad con implementación pequeña |
| D08 | Horizonte público 30 días, personal 90; slots 15/30/60; duración 60/90/120 | Defaults propuestos para acotar calendario y carga; no UI de políticas avanzadas |
| D09 | Usuario login por username; admin crea cuentas fuera SPA | Menor alcance, auth nativa |
| D10 | Recurrencia 2–8, auto mesa variable, sin edición de serie | Cumplir requisito sin motor complejo |
| D11 | Terminales liberan; en curso solo bloquea intervalo planificado; sin gestión de overruns | Simplificación académica documentada, aviso de vencida |
| D12 | CSRF también anónimo; same-origin; idempotencia y versionado | Evitar duplicidades y fallos de seguridad |
| D13 | Sin foto obligatoria portal ni notificaciones externas | Mantener diseño y alcance |
| D14 | Solo cierre excepcional día completo; capacidad 2/4/6 | Reducir complejidad y reproducir demo |
| D15 | No registro ni cancelación pública; datos demo sintéticos | Privacidad y alcance |
| D16 | Último Django estable al inicializar (6.1.3 a 26/11/2026), no 5.x | Requisito explícito del usuario; fijar versión y verificar compatibilidad en 001 |
| D17 | 02/12/2026 · Django 6.1.4 (parche publicado tras redactar docs), DRF 3.18.3, psycopg 3.3.9, pytest 9.2.0, pytest-django 4.14.0, Ruff 0.17.6 | Última estable; pytest-django no declara 6.1 en clasificadores pero la suite pasa. Consecuencia: revisar parches de seguridad antes de 011 |
| D18 | 02/12/2026 · Python 3.13 (3.13.18 local vía uv en espacio de usuario; venv recreado) en lugar de 3.12 | Soportado por Django 6.1 y Vercel; no hay 3.12 en el entorno. `.python-version` = 3.13 para Vercel |
| D19 | 02/12/2026 · oxlint en vez de ESLint; SCSS 7-1 en `src/sass/` con alias Vite en vez de `src/styles` | Reutiliza scaffold existente sin dependencias extra |
| D20 | 02/12/2026 · Spike aislado en app `apps/spike` (modelo con ExclusionConstraint + btree_gist). En 002 se borran app y migraciones y se recrea la DB local; Neon del spike en proyecto/branch propio que se descarta | Ningún historial de migraciones futuro referencia el spike. La extensión btree_gist pasa a migración de `bookings` (004) |
| D21 | 02/12/2026 · PostgreSQL 19 en desarrollo/test (nativo WSL, socket peer, rol sin contraseña con CREATEDB) y Neon PG 19 en demo | Django 6.1 exige ≥15; misma versión mayor en local y Neon. btree_gist 1.9 se crea sin superusuario (extensión trusted). PG 19 es reciente (19/11/2026): riesgo bajo, validado con migraciones y tests |
| D22 | 02/12/2026 · CSRF anónimo mediante permiso `CsrfProtectedAllowAny` (CSRFCheck explícito) en vez de `csrf_protect` | Las vistas DRF son `csrf_exempt`, así que `csrf_protect` no actúa; SessionAuthentication solo exige CSRF a autenticados |
| D23 | 02/12/2026 · Sin `MAILERS`/email en settings; `check --deploy` deja W004 (HSTS) y W008 (SSL redirect) como excepciones controladas por env | MesaFlow no envía correo (alcance). HSTS solo tras verificar HTTPS real; redirección HTTPS en el edge de la plataforma |
| D24 | 02/12/2026 · Despliegue en Vercel aplazado a 011; 001 validada en local y contra Neon PG 19 real | No consumir recursos de Vercel durante el desarrollo. Riesgo: los puntos no documentados de Vercel Services se descubren al final; mitigación: fallback Render ya preparado |
| D25 | 02/12/2026 · Shell del panel: secciones aún no construidas visibles y deshabilitadas con etiqueta "PRONTO" (como en el diseño); `/` redirige a `/login` hasta 007; `PATCH /api/auth/me/` (perfil propio, R15 opcional) se implementa con Configuración en 009 | Navegación estable desde el inicio sin enlaces rotos; perfil editable vive en su pantalla |
| D26 | 02/12/2026 · Rate limit de login se implementa en 004 junto al contador DB compartido con el POST público (T23) | Un único mecanismo (security.md) en vez de dos; hasta 004 el login solo tiene CSRF y errores genéricos |
| D27 | 02/12/2026 · Playwright como devDependency de `frontend/`, specs en `e2e/` raíz (architecture.md); Django en 8010 y `vite preview` en 4174 contra DB local `mesaflow_e2e`, con script que rechaza hosts no locales. Fuentes Manrope y Cormorant Garamond variables (woff2 latin, OFL) en `public/fonts` | Sin `package.json` extra en la raíz; E2E aislado de desarrollo y nunca contra Neon |
| D28 | 02/12/2026 · Código de error nuevo `invalid_transition` (409) para acciones de estado no permitidas y ediciones de reservas cerradas o ya iniciadas. Fecha cerrada, hora fuera de rejilla, pasada o fuera de horizonte devuelven 400 `validation_error` con el campo `date` o `time` | El contrato no tenía código para ese caso; 409 por ocupación queda separado de una entrada no reservable |
| D29 | 02/12/2026 · Edición: cambiar fecha u hora aplica la duración actual; cambiar solo comensales o mesa conserva el intervalo. `table_id` explícito se valida, `null` reasigna y omitido mantiene la mesa si sigue siendo válida. Campos desconocidos → 400 | Concreta BR04/BR09 sin sustituir en silencio una mesa pedida |
| D30 | 02/12/2026 · Rate limit con contador DB de ventana fija (`RateLimitBucket`, sujeto con HMAC). Login: 10/5 min por IP y usuario, los accesos correctos ponen a cero el contador. Reserva pública: 10/10 min por IP y 60/10 min global. IP leída solo de `CLIENT_IP_META_KEY`; en producción vacío por defecto (solo límite global en reservas y por usuario en login) | Funciona entre instancias serverless sin confiar en cabeceras falsificables. La cabecera de Vercel/Render se configura y verifica en 011. Sin IP fiable, terceros pueden agotar el límite de un usuario |
| D31 | 02/12/2026 · API de mesas, horarios y cierres implementada en 004 junto a su protección; la interfaz llega en 009 | T15 exige probar el bloqueo real; los modelos críticos no se registran en Django admin |
| D32 | 02/12/2026 · FullCalendar 7.1.5 (`@fullcalendar/react`, plugins en subrutas, MIT) con `temporal-polyfill` como peer. Carga diferida de la página. Sin paquetes `@fullcalendar/core` ni plugins sueltos, que son de la v6 | Versión estable vigente; soporta `Europe/Madrid` sin conector adicional |
| D33 | 02/12/2026 · El calendario devuelve `closed_periods` `{start_at,end_at,full_day}` calculados en servidor. En la vista mes solo se marcan los días cerrados completos | El navegador no recalcula horarios ni cierres |
| D34 | 02/12/2026 · Series: un día cerrado o sin mesa es conflicto por fecha (`CLOSED`, `FULL`, `NO_CAPACITY`); pasado, hora fuera de rejilla, mesa no apta o última fecha a más de 90 días son 400. El preview no exige contacto. `series_conflict` incluye `details.conflicts [{date,reason}]`; la repetición idempotente, `current_statuses` por referencia. `series` añade `occurrence_count` y la búsqueda admite la referencia de serie | Concreta BR06 y el contrato; no se envían datos personales para comprobar fechas |
| D35 | 02/12/2026 · El portal no afirma que se envíe un correo (texto del diseño descartado) y muestra los datos del local en el pie, en todos los pasos. Una repetición idempotente de una reserva ya cancelada no se presenta como confirmada. El backend E2E vacía los contadores de rate limit al arrancar | El MVP no envía correos; las ejecuciones E2E comparten IP |

D01–D03 y D16 reflejan decisiones del usuario. Las demás son decisiones de especificación propuestas para cerrar ambigüedades; revisar antes de implementación si el propietario quiere cambiarlas. No cambiar en silencio. Añadir fecha, razón y consecuencias a decisiones futuras.
