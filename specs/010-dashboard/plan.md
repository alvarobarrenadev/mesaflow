# 010 · Plan técnico

## Lectura necesaria
`spec.md`, `tasks.md`, `../../docs/constitution.md` y los apartados pertinentes de `../../docs/design-system.md`, `../../docs/business-rules.md`, `../../docs/api-contract.md`, `../../docs/data-model.md`.

## Secuencia
1. Implementar agregados según BR12 y endpoint dashboard; reutilizar estado BR11.
2. Crear KPIs, Chart.js, resumen de servicios, próximas reservas y accesos rápidos.
3. Conectar fecha/hora, errores, vacío y refresco tras mutaciones.
4. Verificar contadores contra plano, fin exacto, cero mesas y reservas canceladas/no-show.

## Verificación
| ID | Caso | Resultado |
|---|---|---|
| T16 | Dashboard/plano misma hora, fin exacto, terminales, cero activas | Métricas coherentes |

Ejecutar los tests pertinentes a los entregables de esta spec; si requieren trabajo posterior, registrar dependencia y volver a ejecutarlos en integración. No inventar resultados. Actualizar `../../docs/progress.md`.
