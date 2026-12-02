# 005 · Plan técnico

## Lectura necesaria
`spec.md`, `tasks.md`, `../../docs/constitution.md` y los apartados pertinentes de `../../docs/design-system.md`, `../../docs/user-flows.md`, `../../docs/api-contract.md`, `../../docs/permissions.md`, `../../docs/business-rules.md`.

## Secuencia
1. Implementar lectura paginada, filtros, búsqueda y rango calendario según API.
2. Crear lista, detalle y formulario manual; acciones de estado y confirmación destructiva.
3. Integrar FullCalendar estándar día/semana/mes, filtros, navegación y duración de eventos.
4. Probar filtros, rangos, edición, cancelación, errores y navegación; invalidar query keys.

## Verificación
| ID | Caso | Resultado |
|---|---|---|
| T08 | Edición se excluye a sí misma; version stale; conflicto nueva mesa | Éxito o 409 sin pérdida |
| T14 | Todas transiciones válidas e inválidas, no-show antes de hora, llegada fuera | Reglas y version correctas |
| T18 | Calendario rangos día/semana/mes y filtros, paginación | Datos y estados correctos |

Ejecutar los tests pertinentes a los entregables de esta spec; si requieren trabajo posterior, registrar dependencia y volver a ejecutarlos en integración. No inventar resultados. Actualizar `../../docs/progress.md`.
