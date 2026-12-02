# 006 · Plan técnico

## Lectura necesaria
`spec.md`, `tasks.md`, `../../docs/constitution.md` y los apartados pertinentes de `../../docs/data-model.md`, `../../docs/business-rules.md`, `../../docs/api-contract.md`, `../../docs/user-flows.md`, `../../docs/design-system.md`, `../../docs/testing-strategy.md`.

## Secuencia
1. Crear/ajustar modelo de serie y endpoints preview/confirmación con contrato.
2. Implementar cálculo por fecha local, selección de mesa y atomicidad con mutex compartido.
3. Crear controles de recurrencia, preview, conflictos y referencias en detalle.
4. Probar cambio de hora estacional, serie válida, conflicto y carrera con reserva individual.

## Verificación
| ID | Caso | Resultado |
|---|---|---|
| T11 | Serie 4 válida, fechas locales cruzan DST | 4 filas, referencias únicas |
| T12 | Serie con conflicto en tercera, incluyendo carrera con manual | 0 filas/serie si falla |

Ejecutar los tests pertinentes a los entregables de esta spec; si requieren trabajo posterior, registrar dependencia y volver a ejecutarlos en integración. No inventar resultados. Actualizar `../../docs/progress.md`.
