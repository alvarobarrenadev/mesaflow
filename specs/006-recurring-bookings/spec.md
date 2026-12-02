# 006 · Reservas recurrentes

## Objetivo y alcance
Series semanales de 2–8 ocurrencias, vista previa y creación atómica.

Dependencias: 004, 005. Requisitos: R06.

## F04 Recurrencias (R06)

Solo personal. Selección de 2–8 ocurrencias semanales, misma hora local, personas y datos; mesa automática para cada fecha (puede variar) o una mesa fija seleccionada por personal. Preview de todas las fechas con disponibilidad y conflictos; no bloquea capacidad. Confirmar repite validación transaccional; todo o nada. Serie identificada por referencia común; cada ocurrencia tiene referencia individual. Edición/cancelación individual, sin propagación masiva ni reglas RRULE.

## Criterios de aceptación
| ID | Dado / cuando | Entonces | Requisitos / pruebas |
|---|---|---|---|
| AC06 | Serie de 4 viernes disponibles | 4 registros vinculados, misma hora local | R06 T11 |
| AC07 | Una fecha de la serie no disponible | Preview señala fecha y confirmación no crea ninguna | R06 T12 |

Los criterios que dependen de una spec posterior se registran como pendientes de integración, nunca como superados. Respetar las reglas globales; no extender alcance.
