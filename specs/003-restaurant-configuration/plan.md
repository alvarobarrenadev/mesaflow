# 003 · Plan técnico

## Lectura necesaria
`spec.md`, `tasks.md`, `../../docs/constitution.md` y los apartados pertinentes de `../../docs/data-model.md`, `../../docs/business-rules.md`, `../../docs/permissions.md`, `../../docs/api-contract.md`.

## Secuencia
1. Crear singleton de configuración y modelos/constraints de mesas, horarios, cierres.
2. Crear seed con 12 mesas, 44 plazas, horario acordado y cuentas de desarrollo sin secretos.
3. Implementar validación estructural de turnos y capacidades; preparar servicios de configuración con contrato para 004.
4. Probar migraciones y seed idempotente; registrar AC09 como pendiente hasta integración 004/009.

## Verificación
| ID | Caso | Resultado |
|---|---|---|
| T07 | Duración/intervalo cambian, reservas existentes mantienen fin | No alteración implícita |
| T15 | Cambio horario/mesa/cierre incompatible con futura | 409; sin cambios |
| T24 | Seed desde cero, rerun sin duplicar; constraints y migración | Reproducible |

Ejecutar los tests pertinentes a los entregables de esta spec; si requieren trabajo posterior, registrar dependencia y volver a ejecutarlos en integración. No inventar resultados. Actualizar `../../docs/progress.md`.
