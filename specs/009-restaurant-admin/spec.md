# 009 · Administración de mesas, horarios y contacto

## Objetivo y alcance
UI administrativa de mesas, horarios, cierres y contacto fijo; no personalización ni zonas dinámicas. F06 incluye el plano ya entregado en 008.

Dependencias: 004, 008. Requisitos: R09 R10 R15.

## F06 Mesas y plano (R09, R12)

Admin crea/edita mesa con código único, capacidad 2/4/6 y zona fija Interior/Terraza. Activación/desactivación; impedir cambios incompatibles con reservas activas futuras o en curso. No borrar mesas. Plano CSS Grid agrupado por zona, sillas según capacidad; selector fecha/hora, ahora, zona, leyenda, contadores, detalle y futuras reservas. Seleccionar mesa disponible abre reserva con esa mesa si la hora es reservable; estado de una mesa en un instante no garantiza disponibilidad de toda la duración. Estado y capacidad proceden del servidor. Sin editor de coordenadas.

## F10 Configuración (R15–R16)

Solo admin edita dirección/teléfono/email del local; nombre, cocina, logo, zona horaria y zonas son fijos. Aforo derivado de mesas activas, nunca editable. Perfil visible del usuario. Confirmaciones accesibles, errores inline, estados de carga, teclado, responsive. Mostrar notificaciones visuales, no notificaciones externas.

## Límite
F06 incluye el plano ya entregado en 008; no reimplementarlo. F07 (`../003-restaurant-configuration/spec.md`) define las reglas completas de horarios.

## Criterios de aceptación
| ID | Dado / cuando | Entonces | Requisitos / pruebas |
|---|---|---|---|
| AC09 | Admin desactiva mesa o cierra fecha con reserva futura | 409 y referencias; sin cambios; tras resolver se guarda | R09 R10 T15 |
| AC14 | Admin actualiza contacto; staff intenta cambiarlo | Admin guarda y portal refleja; staff 403; marca fija | R15 R18 T17 |

Los criterios que dependen de una spec posterior se registran como pendientes de integración, nunca como superados. Respetar las reglas globales; no extender alcance.
