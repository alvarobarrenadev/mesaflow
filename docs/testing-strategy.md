# Estrategia de pruebas

Pruebas de dominio y API en Pytest/pytest-django contra PostgreSQL real; frontend Vitest/Testing Library; Playwright E2E con DB de test separada. CI: servicio PostgreSQL, migraciones desde cero, backend lint (Ruff opcional fijado), pytest, pnpm install --frozen-lockfile, lint, typecheck, Vitest, build y E2E críticos. No ejecutar pruebas mutantes contra Neon de demo. Reloj controlado e independientes del calendario real; seeds relativos a fecha y válidos. No mockear la constraint/concurrencia.

| ID | Caso | Resultado |
|---|---|---|
| T01 | Login correcto/incorrecto, logout, anónimo y usuario sin grupo | Acceso solo autorizado |
| T02 | Login/public POST sin CSRF, token inválido o sesión expirada | 403/401; no escritura |
| T03 | Mesa exacta vs mayor, menor ocupada, mesa desactivada, 7 invitados | Mejor válida o rechazo |
| T04 | Solapamiento exacto, ambos bordes, contenido, contenedor | Rechazo en servicio y DB |
| T05 | Fin de A = inicio de B; otras mesas; cancelada/terminal | Permitido |
| T06 | Apertura/cierre, lunes, cierre excepcional, turno desactivado, hora fuera rejilla | Slots correctos, POST revalida |
| T07 | Duración/intervalo cambian, reservas existentes mantienen fin | No alteración implícita |
| T08 | Edición se excluye a sí misma; version stale; conflicto nueva mesa | Éxito o 409 sin pérdida |
| T09 | Dos conexiones compiten por última mesa | Solo una reserva; otra 409 |
| T10 | Dos peticiones compiten, dos mesas válidas | Dos reservas distintas |
| T11 | Serie 4 válida, fechas locales cruzan DST | 4 filas, referencias únicas |
| T12 | Serie con conflicto en tercera, incluyendo carrera con manual | 0 filas/serie si falla |
| T13 | Reintento misma idempotency key y payload; payload cambiado | Misma entidad / 409 |
| T14 | Todas transiciones válidas e inválidas, no-show antes de hora, llegada fuera | Reglas y version correctas |
| T15 | Cambio horario/mesa/cierre incompatible con futura | 409; sin cambios |
| T16 | Dashboard/plano misma hora, fin exacto, terminales, cero activas | Métricas coherentes |
| T17 | Public API sin PII; staff no administra; PATCH campos indebidos | Sin filtración ni escalada |
| T18 | Calendario rangos día/semana/mes y filtros, paginación | Datos y estados correctos |
| T19 | Portal 3 pasos -> reserva aparece en panel | Persistencia única |
| T20 | Conflicto entre selección y confirmación, doble clic | UX correcta; no duplicación |
| T21 | Responsive 390/768/1440, teclado y errores | Sin clipping global; foco y labels |
| T22 | Deploy smoke: SPA deep link, cookies, CSRF, DB y health | Funciona en mismo origen |
| T23 | Rate limit y datos no válidos, notas HTML, límites API | 429/400, texto seguro |
| T24 | Seed desde cero, rerun sin duplicar; constraints y migración | Reproducible |

## Concurrencia

`pytest.mark.django_db(transaction=True)` o TransactionTestCase, threads con conexiones independientes, barrier antes de operaciones (no después de adquirir mutex), timeout y join. No TestCase que envuelve y oculta locking. Para probar constraint directa, insertar fuera de servicios y assert IntegrityError en atomic independiente. Casos simultáneos para creación/serie y cambio cierre vs reserva. Verificar número de registros y ausencia de solapes tras commit, no solo status HTTP.

## E2E mínimos

Login→manual→detalle→cancelación; portal→confirmación→panel; serie válida y conflictiva; editar horarios y detectar conflicto; filtros/calendario/plano; logout y ruta privada; móvil portal/panel. Usar fixtures controladas. Verificación manual de UX con diseño de referencia, no screenshots del prototipo como prueba de implementación.

## Gates

Cada fase ejecuta pruebas de requisitos afectados. Fase final suite completa, build y `manage.py check --deploy` (resolver advertencias relevantes y documentar excepciones justificadas). Evidencias en `progress.md`, sin inventar recuentos o cobertura. No objetivo artificial de número de tests.
