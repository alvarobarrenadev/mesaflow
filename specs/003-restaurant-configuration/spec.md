# 003 · Mesas, horarios y cierres: base de dominio

## Objetivo y alcance
Crear modelos de restaurante, mesa, horarios, cierres y settings; seed reproducible. Las interfaces admin se completan en 009. La protección de reservas futuras se integra con 004; no exponer mutaciones hasta entonces.

Dependencias: 002. Requisitos: R09 R10.

## F07 Horarios y cierres (R10)

Lunes cerrado, martes a domingo comida 13:00–16:30 y cena 20:00–23:30 como seed inicial acordado. Cada día puede activar/desactivar ambos turnos, abrir/cerrar; turnos no se solapan ni cruzan medianoche. Duración global inicial 90 minutos (60/90/120), intervalo inicial 30 (15/30/60). Cierres excepcionales de día completo, fecha única y motivo. Cambios no invalidan reservas activas futuras: bloquear con mensaje y referencias; duración nueva solo para creaciones o reprogramación explícita. Sin edición de turnos parciales de cierre excepcional.

## Horarios
F07 define también la interfaz posterior; esta spec implementa solo la persistencia y validación estructural.

## Criterios de aceptación
| ID | Dado / cuando | Entonces | Requisitos / pruebas |
|---|---|---|---|
| G003 | Migraciones y seed ejecutados dos veces | Modelos válidos, 12 mesas y 44 plazas sin duplicidad; AC09 se verifica tras 004/009 | T24 |

Los criterios que dependen de una spec posterior se registran como pendientes de integración, nunca como superados. Respetar las reglas globales; no extender alcance.
