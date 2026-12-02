# Modelo de datos

PostgreSQL obligatorio. Usar PK BigAutoField salvo referencia pública aleatoria. Migraciones Django versionadas. Fechas con timezone; `DateField`/`TimeField` solo para horario civil. Nombres en inglés, labels en español.

## User (Django nativo)

Username único, email, first_name, last_name, password hash, is_active. Grupos `staff_restaurant` y `restaurant_admin`, no confundir con `is_staff` de Django admin. Usuarios sin grupo denegados. Superusuario solo operador. No Customer separado: contacto snapshot por reserva, sin CRM.

## RestaurantSettings (singleton pk=1)

`address`, `phone`, `email`; `reservation_duration_minutes` (60/90/120, default 90), `booking_interval_minutes` (15/30/60, default 30). PK=1 mediante check y seed en migración; no borrar. Nombre Casa Oliva, timezone y tipo de cocina constantes. La fila funciona como mutex transaccional de disponibilidad; cualquier escritura de dominio adquiere `select_for_update()` sobre ella primero. Aforo calculado, no campo.

## Table

`id`, `code` unique (normalizado uppercase, 1–12 chars), `capacity` choices 2,4,6, `zone` choices INTERIOR,TERRACE, `is_active` default true, timestamps. FK de Booking PROTECT. Índice `(is_active, capacity, code)`. No borrado por UI.

## Availability

`weekday` 0=lunes … 6=domingo, `service` LUNCH/DINNER, `is_enabled`, `opening_time`, `closing_time`. Unique weekday+service; checks weekday 0–6 y open < close (sin cruzar día); servicio habilitado y válido para toda la duración. Validación cruzada de turnos por servicio de dominio, no check SQL entre filas. Seed 14 filas, lunes deshabilitado.

## Closure

`date` unique, `reason` max 120, `created_at`; cierres de día completo. Sin fechas pasadas al crear; editar/eliminar conforme reglas. No simular cierre parcial.

## RecurringBooking

`id`, `reference` unique aleatoria, `first_date`, `local_time`, `occurrence_count` 2–8, `created_by` FK User SET_NULL, `created_at`. Frecuencia semanal fija. No scheduler. El grupo guarda parámetros iniciales; cambios individuales no los reescriben.

## Booking

`id`, `reference` unique aleatoria (p.ej. RES- + 12 chars base32 seguros, no secuencial), `table` FK PROTECT, `customer_name` 120, `customer_email` EmailField max 254, `customer_phone` 32, `guests` 1–6, `start_at`, `end_at`, `status` PENDING/CONFIRMED/IN_PROGRESS/COMPLETED/CANCELLED/NO_SHOW, `origin` ONLINE/MANUAL, `notes` max 500 blank, `created_by` User SET_NULL nullable (online null), `series` FK RecurringBooking PROTECT nullable, `occurrence_index` nullable (1–8), `arrived_at`/`completed_at` nullable, `created_at`, `updated_at`, `version` entero positivo default 1. Cada fila conserva duración planificada mediante timestamps; no inferirla de settings actuales. Índices `(start_at,status)`, `(table,start_at)`, serie+occurrence único condicional; checks `start_at < end_at`, invitados 1–6, enum estado/origen, versión >=1, serie e índice ambos presentes o ambos nulos. Capacity real validada en servicio. `created_by` no se acepta de cliente. No borrado de reservas en API.

## IdempotencyRecord

`scope` (public_create, staff:<user id>:create, staff:<user id>:series), `key` UUID, `payload_hash` SHA256 de datos normalizados, `booking` FK PROTECT nullable, `series` FK PROTECT nullable, `response_snapshot` JSONField (solo referencia(s), fechas, horas, comensales y estado inicial; nunca PII), `created_at`. Unique(scope,key), exactamente una FK no nula al guardar éxito. El registro se crea en la misma transacción que la reserva/serie. Reintento igual devuelve representación mínima de creación original (referencia, fecha/personas/horario, estado inicial), no PII ni nuevos registros; si estado actual cambió no afirmar que sigue confirmado (devolver `current_status` explícito para reserva individual o estados por referencia en serie, y `replayed: true`; no datos de contacto). Mismo key payload distinto 409. No caducidad automática durante demo; no guardar payload crudo. Claves aleatorias no enumerables. No usar clave de idempotencia como autenticación de detalle.

## RateLimitBucket (solo si se adopta contador DB)

`scope`, `subject_hash`, `window_start`, `count`, `expires_at`; unique(scope,subject_hash,window_start), índice expires_at. Incremento atómico (upsert), transacción breve independiente de creación, contabilizar intentos fallidos; limpiar expirados mediante comando. No almacenar IP ni identificadores en claro.

## Integridad de intervalos

Activar extensión `btree_gist` en migración previa. ExclusionConstraint GiST sobre `table WITH =` y `TSTZRANGE(start_at,end_at,'[)') WITH &&`, condición status IN (PENDING,CONFIRMED,IN_PROGRESS). Usar `django.contrib.postgres.constraints.ExclusionConstraint`, `RangeOperators` y expresión `Func` con output_field DateTimeRangeField. Probar SQL generado en PostgreSQL. Adjacent intervals permitidos. Capturar violación de esa constraint por nombre tras rollback (no continuar dentro de atomic roto); convertir a 409. Si extensión no disponible en entorno objetivo, spec 001 no aprobada: no sustituir silenciosamente por una comprobación frontend.

## Semilla

M01/M02 interior 2; M03/M04/M05 interior 4; M06/M07 interior 6; M08 interior 4; M09/M10 terraza 2; M11/M12 terraza 4. Total 44. Datos ficticios relativos a hoy y respetando horario, capacidad y estado. Comando `seed_demo` explícito e idempotente; no tocar datos reales, sin contraseña por defecto, no ejecutar por build. `create_staff` o gestión nativa segura. Pruebas con fábricas separadas.
