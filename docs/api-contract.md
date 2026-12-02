# Contrato API v1

JSON, snake_case. Fechas YYYY-MM-DD, hora local HH:mm, timestamps ISO 8601 con offset. Enum en inglés, frontend traduce. Sesiones/cookie y CSRF; token en memoria. Responses privadas no-store. No CORS abierto. API versionada por documentación, sin necesidad de prefijo v1 en MVP.

| Método | Ruta | Permiso / función |
|---|---|---|
| GET | /api/health/ | Público, estado básico sin secretos |
| GET | /api/auth/csrf/ | Público, token y cookie |
| POST | /api/auth/login/ | Anónimo + CSRF, username/password |
| POST | /api/auth/logout/ | Autenticado + CSRF |
| GET | /api/auth/me/ | Personal, id/username/name/email/role |
| PATCH | /api/auth/me/ | Personal, nombre/email propio (opcional R15) |
| GET | /api/public/restaurant/ | Público, marca fija y contacto |
| GET | /api/public/availability/?date=&guests= | Público, slots sin mesas/PII |
| POST | /api/public/bookings/ | Público + CSRF + idempotency, auto confirmada |
| GET | /api/availability/?date=&guests=&exclude_booking_id= | Personal, slots/mesas compatibles |
| GET | /api/bookings/?search=&date=&table=&zone=&status=&page= | Personal, paginado |
| POST | /api/bookings/ | Personal + idempotency, manual |
| GET/PATCH | /api/bookings/{id}/ | Personal, detalle/edición con version |
| POST | /api/bookings/{id}/confirm/ | Personal, version |
| POST | /api/bookings/{id}/arrive/ | Personal, version |
| POST | /api/bookings/{id}/complete/ | Personal, version |
| POST | /api/bookings/{id}/cancel/ | Personal, version |
| POST | /api/bookings/{id}/no-show/ | Personal, version |
| GET | /api/bookings/calendar/?start=&end=&table=&zone=&status=&service= | Personal, rango [start,end), max 42 días |
| POST | /api/bookings/recurring/preview/ | Personal, sin escritura |
| POST | /api/bookings/recurring/ | Personal + idempotency, serie atómica |
| GET | /api/tables/ | Personal, lista; admin gestiona |
| POST | /api/tables/ | Admin, crear |
| PATCH | /api/tables/{id}/ | Admin, editar/activar/desactivar |
| GET | /api/tables/status/?date=&time=&zone= | Personal, plano y resumen |
| GET | /api/hours/ | Personal, turnos + settings de reserva |
| PUT | /api/hours/ | Admin, reemplazo completo validado atómicamente |
| GET/POST | /api/closures/ | Personal lectura/admin creación |
| PATCH/DELETE | /api/closures/{id}/ | Admin, editar/eliminar |
| GET/PATCH | /api/settings/ | Personal lectura/admin contacto |
| GET | /api/dashboard/?date=&time= | Personal, KPIs |

No DELETE de reservas o mesas. Ordenar rutas fijas `calendar`, `recurring`, `status` antes de dinámicas. HTTP 201 para creación, 200 lectura/edición/transición, 204 logout/delete cierre, replay 200. DRF puede devolver 403 para sesión no autenticada; frontend verifica `/me` y diferencia `not_authenticated` de `permission_denied`. Normalizar errores por código. 400 validación, 409 conflicto/versión/clave, 404 inexistente, 429 rate limit, 503 indisponibilidad temporal, 500 genérico.

## Ejemplos de payload

Disponibilidad GET: `date`, `guests`, `duration_minutes`, `slots` array `{time, end_time, service, available, reason}`; personal añade `available_tables:[{id,code,capacity,zone}]` por slot. `reason` enum CLOSED/NO_CAPACITY/PAST/FULL u omitir si disponible. Día cerrado puede devolver slots vacíos y `day_closed:true`. Público no incluir identificadores de mesas ni reservas.

Creación pública POST (header Idempotency-Key UUID y X-CSRFToken):

```json
{"date":"2027-01-15","time":"14:00","guests":2,"customer_name":"Persona Demo","customer_email":"demo@example.invalid","customer_phone":"600000001","notes":""}
```

Fechas ilustrativas, no fixture permanente. Respuesta pública:

```json
{"reference":"RES-X4T7N8KM2P6Q","date":"2027-01-15","time":"14:00","end_time":"15:30","guests":2,"status":"CONFIRMED"}
```

Manual mismo payload + `table_id` nullable y `status` PENDING/CONFIRMED (solo creación). Backend fija origin/created_by. Staff detail añade id, referencia, contacto, guests, start_at/end_at, table `{id,code,capacity,zone}`, origin, status, notes, series `{id,reference,occurrence_index,occurrence_count}` o null, timestamps, version, `allowed_actions`. PATCH `{version, ...campos permitidos}`; si cambia fecha/time/guests/table se revalida; solo contacto/notas en curso. Transición `{version}`. No aceptar status en PATCH. Listado DRF `{count,next,previous,results}` (navegación por páginas; no confiar en URLs externas).

Serie: payload manual + `occurrence_count` 2–8; en el preview los datos de contacto son opcionales. Preview `{valid, occurrences:[{date,time,available,table?,reason?}]}`; preview 200 incluso con conflicto de disponibilidad, 400 para entrada inválida. Confirmación `201 {series_reference, bookings:[...staff detail]}` o 409 `series_conflict` con `details.conflicts:[{date,reason}]`. Revalidar, no confiar en preview. Idempotencia por actor/operación. Replay 200 con representación mínima original de la creación, `replayed: true` y estado actual por referencia; para creación individual `current_status` y para series `current_statuses:{referencia:estado}`. El cliente no presenta una confirmación nueva si ya está cancelada.

Calendario: parámetros `start`/`end` fechas locales, end exclusivo; default sin CANCELLED/NO_SHOW, filtro explícito permite ambos. Respuesta `events` con staff detail mínimo (id, ref, nombre, guests, table, status, start_at/end_at), `closed_periods` o config suficiente para pintar cierre. No rango >42 días. Filtro service LUNCH/DINNER según hora local; histórico fuera de turno no entra en ese filtro.

Plano: `{date,time,closed,counts:{available,reserved,occupied,disabled},tables:[{id,code,zone,capacity,is_active,state,current_booking?,upcoming:[...] }],overdue_in_progress:[...]}`. Counts corresponden al conjunto filtrado; próximo máximo 5 por mesa, orden ascendente y futuro respecto a now. Dashboard `{date,time,reservations_count,guests_count,active_tables,available_tables,reserved_tables,occupied_tables,occupancy_percent,hourly:[{time,count}],services:[{service,count,guests}],upcoming:[...]}`. BR11/12 son normativas.

Hours PUT `{days:[{weekday,service,is_enabled,opening_time,closing_time} ...14],reservation_duration_minutes,booking_interval_minutes}`. Settings PATCH contacto. Closure `{date,reason}`. Table `{code,capacity,zone,is_active}`. Filtros permitidos y paginación acotada.

## Errores normalizados

```json
{"code":"booking_conflict","message":"Ya no hay una mesa disponible para ese horario.","fields":{},"details":{}}
```

Códigos `validation_error`, `booking_conflict`, `series_conflict`, `schedule_conflict`, `table_conflict`, `stale_version`, `invalid_transition`, `idempotency_conflict`, `not_authenticated`, `permission_denied`, `csrf_failed`, `rate_limited`, `not_found`, `service_unavailable`. Details públicos sin PII; staff conflicto de config puede incluir referencias. Respuestas no filtran trazas. Documentar contrato con ejemplos ejecutados al implementar, actualizar solo si no rompe requisitos y registrar decisión.
