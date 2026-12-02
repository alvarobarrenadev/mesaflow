# Reglas de negocio

## BR01 · Fechas y servicio

`now` del servidor, Europe/Madrid para fecha y hora civil. API acepta fecha ISO YYYY-MM-DD y hora HH:mm local en creación, devuelve timestamps ISO 8601 con offset. Convertir a aware datetime y persistir UTC; recurrencia suma semanas a fecha local, no segundos UTC. Solo servicios dentro del mismo día y horario configurado; los horarios de servicio acordados no coinciden con horas ambiguas DST. Rechazar cualquier hora inexistente/ambigua si una configuración posterior la permite; no adivinar fold. Para crear/reprogramar, inicio >= now; público hoy..hoy+30 días inclusive, personal hasta hoy+90 días inclusive (incluidas series). No modificar intervalo de reserva pasada ni iniciar una serie en pasado. Sin tiempo mínimo adicional.

## BR02 · Generación de horarios

Por turno habilitado y día no cerrado: iterar desde apertura con intervalo configurado; incluir inicio solo si inicio+duración <= cierre. Si día cerrado o turno deshabilitado, no generar. Omitir inicios pasados y aplicar horizonte. Para edición excluir la propia reserva de conflicto. La API revalida que la hora pertenece a los slots (no confiar en input HTML). No usar un rango fijo del prototipo. Ejemplo 13:00–16:30, 90/30: último inicio 15:00; cena 20:00–23:30: último 22:00.

## BR03 · Solapamiento

Intervalo semiabierto [start,end). Dos reservas se solapan si `existing.start_at < new_end and existing.end_at > new_start`. Mismo recurso y estado bloqueante. Casos: exacto, contenido, contiene, cruza inicio/fin todos prohibidos; tocar límite permitido. Pendiente, confirmada y en curso bloquean. Terminales no bloquean. No usar igualdad de hora ni comparar únicamente el comienzo.

## BR04 · Asignación

Filtrar mesas activas con capacidad >= invitados; excluir cualquier solapamiento en intervalo completo. Orden `(capacity, code, id)`, seleccionar primera. Si personal solicita mesa, validar que es compatible y libre, no sustituir silenciosamente. Público nunca elige mesa. Sin combinación de mesas. Si no hay ninguna mesa válida, 409. Preview y consulta no son garantía.

## BR05 · Creación concurrente

Todas las mutaciones que alteran disponibilidad, incluidos cambios de estado, reprogramación, mesas, horarios y cierres, adquieren primero el bloqueo de singleton RestaurantSettings con `transaction.atomic()` y `select_for_update()` (sin red externa dentro de transacción). Después releer settings, idempotencia, reserva y candidatos; validar, escribir, commit. Mantener orden singleton→resto para evitar deadlocks. Serializar escrituras es intencional: un restaurante pequeño, simplicidad frente a throughput. La constraint GiST protege aun frente a escrituras que omitan el servicio. La lectura normal no bloquea, puede quedar obsoleta; revalidar al confirmar. No reintentar errores desconocidos sin límite. Prueba real con conexiones independientes. La propia reserva se excluye al editar. Versión optimista obligatoria en cambios de reserva.

Pseudocódigo:

```text
atomic:
  lock settings singleton
  check idempotency (same payload -> replay; mismatch -> 409)
  validate date, service, duration, guests, closure
  choose available table or validate requested one
  insert booking (DB constraint)
  store idempotency record
commit
```

## BR06 · Recurrencia atómica

Count 2–8 incluye primera. Para i=0..count-1, fecha base +7*i días locales, misma hora, contacto y personas. Auto puede elegir distinta mesa cada fecha; mesa fija solo si disponible en todas. Preview devuelve fechas y conflictos sin escribir. Confirmación obtiene mutex, recalcula todas, valida todos los horizontes y constraints; crea serie y todas las ocurrencias dentro de una única atomic. Cualquier fallo revierte todo. No reservas parciales. No editar/cancelar serie en bloque. Reintento idempotente.

## BR07 · Estados

Ver transiciones de 03. Todas en servidor, version++ y timestamp de llegada/completado cuando procede. No auto-cancelaciones ni tareas programadas. Terminales solo lectura. Reserva en curso bloquea únicamente su intervalo; si se supera, warning y resolución manual (no extensión dinámica). Completar libera el resto del intervalo; no reservar en pasado. Cancelar/no-show liberan de inmediato. Pendiente expirada se resuelve manualmente. Estado no editable en PATCH genérico.

## BR08 · Cambios de mesa

Alta código único, capacidad 2/4/6 y zona fija. Rechazar desactivación, reducción de capacidad incompatible o cambio de zona si afecta una reserva bloqueante futura/en curso (zona cambiar solo sin activas futuras o en curso). No borrar. Ampliación compatible permitida. Al desactivar sin reservas afectadas, deja de ofertarse. Historia se conserva; nombre/capacidad/zone actuales se consultan de mesa, sin auditoría histórica de cambios de mesa.

## BR09 · Cambios de horario y cierre

Validar turnos sin solapamiento, apertura < cierre, días y horas válidos. Horario/cierre nuevo no puede dejar una reserva bloqueante futura o en curso fuera de un turno o en día cerrado. Rechazar 409 con referencias para resolver manualmente. Cambiar duración/intervalo no reescribe reservas existentes; su intervalo original sigue válido aunque ya no coincida con nueva rejilla. Reprogramación aplica duración/intervalo actuales; edición solo contacto no cambia horas. Borrar cierre reabre disponibilidad según turnos.

## BR10 · Contacto e idempotencia

Validar y recortar texto (nombre, email, teléfono obligatorio; permitir +, dígitos, separadores comunes; 7–15 dígitos útiles). Notes opcional texto plano, máximo 500. No HTML ni PII en URL. Crear exige UUID Idempotency-Key; mismo intento conserva key, cambios intencionales generan nueva. Hash normalizado incluye todos los campos de operación. No guardar claves antes de éxito. Public response no expone datos de terceros, mesa o campos internos. Referencia no es autorización.

## BR11 · Estado de mesa en instante t

Desactivada si no activa; si existe reserva bloqueante con start<=t<end, Ocupada si IN_PROGRESS (en consulta histórica/futura es representación del estado registrado, no sensor real), Reservada si PENDING/CONFIRMED; en caso contrario Disponible. Si turno cerrado, mostrar contexto de cerrado y bloquear acción de reservar; no confundir libre instantáneo con disponibilidad para todo un slot. En curso vencida se señala aparte. No hay ocupación por sensores ni walk-ins. Plano y dashboard usan una misma función.

## BR12 · Métricas

Fecha local seleccionada. Reservas del día y comensales previstos: excluir CANCELLED/NO_SHOW; incluir COMPLETED como actividad del día. Gráfico número de reservas por franja de inicio, mismo conjunto. Resumen por turnos: contar según hora de inicio del turno de referencia (histórico fuera de turno puede aparecer como sin asignar). Ocupación en t = (mesas Reservada+Ocupada)/mesas activas; disponible = mesas activas menos bloqueadas; desactivadas aparte. Si 0 activas, porcentaje null, UI —. Próximas: PENDING/CONFIRMED en fecha seleccionada, start >= max(now, comienzo de fecha) y orden ascendente, hasta 6. No mezclar total diario con ocupación instantánea.
