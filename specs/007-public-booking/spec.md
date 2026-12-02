# 007 · Portal público Casa Oliva

## Objetivo y alcance
Wizard público sin cuenta, identidad fija, confirmación automática.

Dependencias: 004, 005. Requisitos: R02 R03 R13 R18.

## F09 Portal público (R13)

Casa Oliva fijo. Paso 1 fecha (hoy a +30 días), personas, horario por turnos. Paso 2 contacto y resumen, aviso de demo/privacidad. Paso 3 referencia, fecha/hora/personas, contacto del local. No mostrar mesa asignada ni PII en URL. Confirmación automática en backend; si otro cliente ocupa el hueco, volver al paso 1 preservando los campos en memoria. Sin email real ni cuentas. Máximo de 6 coherente con backend; horarios ya transcurridos no aparecen habilitados.

## Criterios de aceptación
| ID | Dado / cuando | Entonces | Requisitos / pruebas |
|---|---|---|---|
| AC10 | Cliente completa wizard | Referencia válida; reserva aparece en panel y bloquea mesa | R13 R03 T19 |
| AC11 | Cliente reenvía la misma creación | No duplica reserva | R03 T13 T20 |
| AC16 | Usuario anónimo manipula payload o accede a detalle | No PII ni modificación; CSRF y roles validados | R18 T02 T17 T23 |

Los criterios que dependen de una spec posterior se registran como pendientes de integración, nunca como superados. Respetar las reglas globales; no extender alcance.
