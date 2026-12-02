# 004 · Motor de disponibilidad y reservas

## Objetivo y alcance
Backend único para reservas manuales y públicas. Incluye restricciones de DB, transacciones, idempotencia, estados y protección de configuración.

Dependencias: 003. Requisitos: R02 R03 R04 R07 R08 R18.

## F02 Disponibilidad y reservas (R02–R04, R07–R08)

Seleccionar fecha, comensales (1–6) y hora disponible. Mostrar turnos, opciones no disponibles y motivo general si no hay huecos. El servidor devuelve horarios y mesas compatibles al personal; público solo horarios. La reserva manual permite elegir otra mesa compatible o dejar asignación automática. Formulario nombre, email, teléfono, comensales, fecha/hora, observaciones opcionales. Referencia generada por servidor. Online confirmada; manual pendiente o confirmada al crear. Sin campo de estado libre al editar. Modificar fecha/hora/mesa solo para pendiente o confirmada y validando nuevamente. En curso permite editar únicamente contacto/notas; terminales solo lectura. Acciones de estado mediante endpoints separados. Cancelación con confirmación y conservación del registro. Conflictos devuelven 409, no sobreescritura silenciosa. Doble clic/refresh de creación protegido por idempotencia.

## Criterios de aceptación
| ID | Dado / cuando | Entonces | Requisitos / pruebas |
|---|---|---|---|
| AC02 | Cliente elige fecha/personas | Solo slots válidos según horario, cierre, duración, capacidad y solapes | R02 R10 T03–06 |
| AC03 | Dos personas reservan mismo último hueco simultáneamente | Una confirma y otra recibe 409; DB sin solapes | R03 R04 T09–10 |
| AC04 | Reserva termina a 15:00 y nueva inicia 15:00 | Permitida, si otros requisitos válidos | R04 T04–05 |
| AC05 | Personal edita o cancela una reserva | Validación completa y acciones permitidas; historial conservado | R07 R08 T08 T14 |
| AC11 | Cliente reenvía la misma creación | No duplica reserva | R03 T13 T20 |

Los criterios que dependen de una spec posterior se registran como pendientes de integración, nunca como superados. Respetar las reglas globales; no extender alcance.
