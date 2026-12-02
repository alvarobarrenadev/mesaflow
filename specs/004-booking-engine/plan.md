# 004 · Plan técnico

## Lectura necesaria
`spec.md`, `tasks.md`, `../../docs/constitution.md` y los apartados pertinentes de `../../docs/data-model.md`, `../../docs/business-rules.md`, `../../docs/security.md`, `../../docs/permissions.md`, `../../docs/api-contract.md`, `../../docs/testing-strategy.md`.

## Secuencia
1. Crear Booking, constraint GiST parcial, idempotencia, migraciones y mutex común.
2. Implementar slots, disponibilidad por intervalo y asignación de menor capacidad; validar horarios, cierres, capacidad y horizonte.
3. Implementar creación/edición/transiciones/versionado con errores normalizados y contratos público/privado.
4. Integrar cambios de mesa, horario y cierre con validación de reservas futuras; no permitir bypass admin.
5. Añadir pruebas de límites, concurrencia real, idempotencia, CSRF, permisos y abuso.

## Verificación
| ID | Caso | Resultado |
|---|---|---|
| T03 | Mesa exacta vs mayor, menor ocupada, mesa desactivada, 7 invitados | Mejor válida o rechazo |
| T04 | Solapamiento exacto, ambos bordes, contenido, contenedor | Rechazo en servicio y DB |
| T05 | Fin de A = inicio de B; otras mesas; cancelada/terminal | Permitido |
| T06 | Apertura/cierre, lunes, cierre excepcional, turno desactivado, hora fuera rejilla | Slots correctos, POST revalida |
| T07 | Duración/intervalo cambian, reservas existentes mantienen fin | No alteración implícita |
| T08 | Edición se excluye a sí misma; version stale; conflicto nueva mesa | Éxito o 409 sin pérdida |
| T09 | Dos conexiones compiten por última mesa | Solo una reserva; otra 409 |
| T10 | Dos peticiones compiten, dos mesas válidas | Dos reservas distintas |
| T13 | Reintento misma idempotency key y payload; payload cambiado | Misma entidad / 409 |
| T14 | Todas transiciones válidas e inválidas, no-show antes de hora, llegada fuera | Reglas y version correctas |
| T15 | Cambio horario/mesa/cierre incompatible con futura | 409; sin cambios |
| T17 | Public API sin PII; staff no administra; PATCH campos indebidos | Sin filtración ni escalada |
| T23 | Rate limit y datos no válidos, notas HTML, límites API | 429/400, texto seguro |

Ejecutar los tests pertinentes a los entregables de esta spec; si requieren trabajo posterior, registrar dependencia y volver a ejecutarlos en integración. No inventar resultados. Actualizar `../../docs/progress.md`.
