# 008 · Plan técnico

## Lectura necesaria
`spec.md`, `tasks.md`, `../../docs/constitution.md` y los apartados pertinentes de `../../docs/design-system.md`, `../../docs/api-contract.md`, `../../docs/business-rules.md`, `../../docs/data-model.md`.

## Secuencia
1. Implementar lectura de estado de mesa con BR11 y contadores compartidos con dashboard.
2. Crear plano CSS Grid dinámico y sillas por capacidad, filtro, fecha/hora y leyenda.
3. Implementar detalle de mesa y futuras reservas; abrir formulario con mesa preseleccionada.
4. Probar fin exacto, estados terminales, cero mesas, cambios de cantidad y responsive.

## Verificación
| ID | Caso | Resultado |
|---|---|---|
| T16 | Dashboard/plano misma hora, fin exacto, terminales, cero activas | Métricas coherentes |

Ejecutar los tests pertinentes a los entregables de esta spec; si requieren trabajo posterior, registrar dependencia y volver a ejecutarlos en integración. No inventar resultados. Actualizar `../../docs/progress.md`.
