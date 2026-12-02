# 005 · Calendario y gestión de reservas

## Objetivo y alcance
Listado, detalle, formulario manual y calendario real; usar motor existente. La sección de recurrencia se conecta en 006.

Dependencias: 004. Requisitos: R05 R07 R08 R14.

## F03 Calendario (R05)

Vistas día, semana y mes, navegación correspondiente a cada vista, Hoy, filtros mesa/zona/estado/turno; rango de consulta por vista. Eventos con nombre, comensales, estado y horas inicio/fin. No ocultar canceladas si se filtran explícitamente; por defecto todas salvo canceladas y no asistió. Diferenciar tramos cerrados (sin reservar). Pulsar evento abre detalle; crear desde hora válida abre formulario prellenado. No drag/drop ni vista de recursos premium. FullCalendar estándar.

## F05 Listado (R14)

Referencia, cliente, fecha, hora, comensales, mesa, estado, origen, acciones. Búsqueda por nombre/teléfono/email/referencia y filtros fecha, mesa, zona y estado. Paginación de servidor 20 por defecto, máximo 100; orden fecha/hora descendente e id como desempate. Incluir canceladas en listado por defecto. Reset de página al filtrar. Vacío sin datos vs sin resultados. Detalle con datos completos, origen, creación, serie y acciones válidas.

## Criterios de aceptación
| ID | Dado / cuando | Entonces | Requisitos / pruebas |
|---|---|---|---|
| AC05 | Personal edita o cancela una reserva | Validación completa y acciones permitidas; historial conservado | R07 R08 T08 T14 |
| AC08 | Personal usa calendario día/semana/mes y filtros | Rango correcto, duración y concurrencia visual, detalle accesible | R05 T18 |
| AC13 | Personal busca nombre/email/teléfono/referencia y filtra | Resultados correctos paginados; sin resultados claro | R14 T18 |

Los criterios que dependen de una spec posterior se registran como pendientes de integración, nunca como superados. Respetar las reglas globales; no extender alcance.
