# 010 · Dashboard operativo

## Objetivo y alcance
KPIs y gráfico por hora, servicios y próximas reservas; coherencia con plano.

Dependencias: 004, 005, 008, 009. Requisitos: R11 R12.

## F08 Dashboard (R11)

Selector de fecha/hora compartido semánticamente con plano. KPIs y gráfico calculados por backend conforme BR12, no con arrays locales. Próximas reservas y resumen de comida/cena. Accesos a creación, calendario y plano. Mostrar cero / no disponible cuando no existen mesas activas, nunca dividir por cero.

## Criterios de aceptación
| ID | Dado / cuando | Entonces | Requisitos / pruebas |
|---|---|---|---|
| AC12 | Dashboard y plano consultan mismo instante | Contadores iguales y capacidad derivada; sin división cero | R11 R12 T16 |

Los criterios que dependen de una spec posterior se registran como pendientes de integración, nunca como superados. Respetar las reglas globales; no extender alcance.
