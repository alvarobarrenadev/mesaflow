# 011 · Validación y entrega

## Objetivo y alcance
Cerrar responsive, accesibilidad, seguridad, pruebas de integración y entrega. No sumar funcionalidades.

Dependencias: 001–010. Requisitos: R01–R18.

## Criterios de aceptación
| ID | Dado / cuando | Entonces | Requisitos / pruebas |
|---|---|---|---|
| AC01 | Personal válido inicia sesión y recarga | Sesión persistente; logout invalida; anónimo no accede | R01/R18 T01–02 |
| AC02 | Cliente elige fecha/personas | Solo slots válidos según horario, cierre, duración, capacidad y solapes | R02 R10 T03–06 |
| AC03 | Dos personas reservan mismo último hueco simultáneamente | Una confirma y otra recibe 409; DB sin solapes | R03 R04 T09–10 |
| AC04 | Reserva termina a 15:00 y nueva inicia 15:00 | Permitida, si otros requisitos válidos | R04 T04–05 |
| AC05 | Personal edita o cancela una reserva | Validación completa y acciones permitidas; historial conservado | R07 R08 T08 T14 |
| AC06 | Serie de 4 viernes disponibles | 4 registros vinculados, misma hora local | R06 T11 |
| AC07 | Una fecha de la serie no disponible | Preview señala fecha y confirmación no crea ninguna | R06 T12 |
| AC08 | Personal usa calendario día/semana/mes y filtros | Rango correcto, duración y concurrencia visual, detalle accesible | R05 T18 |
| AC09 | Admin desactiva mesa o cierra fecha con reserva futura | 409 y referencias; sin cambios; tras resolver se guarda | R09 R10 T15 |
| AC10 | Cliente completa wizard | Referencia válida; reserva aparece en panel y bloquea mesa | R13 R03 T19 |
| AC11 | Cliente reenvía la misma creación | No duplica reserva | R03 T13 T20 |
| AC12 | Dashboard y plano consultan mismo instante | Contadores iguales y capacidad derivada; sin división cero | R11 R12 T16 |
| AC13 | Personal busca nombre/email/teléfono/referencia y filtra | Resultados correctos paginados; sin resultados claro | R14 T18 |
| AC14 | Admin actualiza contacto; staff intenta cambiarlo | Admin guarda y portal refleja; staff 403; marca fija | R15 R18 T17 |
| AC15 | Usuario usa móvil y teclado | Portal y panel navegables, sidebar funcional, focus y errores | R16 T21 |
| AC16 | Usuario anónimo manipula payload o accede a detalle | No PII ni modificación; CSRF y roles validados | R18 T02 T17 T23 |
| AC17 | Evaluador abre demo gratuita y URL directa de SPA | Funciona auth/DB/ruta, persistencia tras cold start, sin gasto | R17 T22 T24 |

Los criterios que dependen de una spec posterior se registran como pendientes de integración, nunca como superados. Respetar las reglas globales; no extender alcance.

## Entrega
Código versionado, README de instalación, `.env.example`, migraciones, seed reproducible, evidencia de tests y guía breve de demo. Enlace gratuito solo si el gate publicado se supera; credenciales del evaluador por canal privado. Registrar restricciones del hosting y criterios pendientes en `docs/progress.md`.
