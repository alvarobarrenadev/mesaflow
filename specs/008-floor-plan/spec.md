# 008 · Plano interactivo de mesas

## Objetivo y alcance
Plano por dos zonas, estado a fecha/hora consultada, selección y reserva desde mesa.

Dependencias: 004, 005. Requisitos: R12.

## Plano (extracto de F06)
Agrupar mesas por Interior/Terraza mediante CSS Grid. Mostrar sillas por capacidad, estados derivados del instante consultado, selector fecha/hora y ahora, filtro, contadores, leyenda y detalle de próximas reservas. Una mesa libre en un instante no garantiza disponibilidad de toda la duración. No editor de plano.

## Criterios de aceptación
| ID | Dado / cuando | Entonces | Requisitos / pruebas |
|---|---|---|---|
| G008 | Consultar plano por fecha/hora | Estado por intervalo, filtros y detalle correctos; AC12 completo se verifica con 010 | T16 |

Los criterios que dependen de una spec posterior se registran como pendientes de integración, nunca como superados. Respetar las reglas globales; no extender alcance.
