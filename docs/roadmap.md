# Roadmap SDD

Ejecutar en orden. 001 es un gate de viabilidad; sin autorización para desplegar, documentar bloqueo y no afirmar que se ha verificado la nube.

| Spec | Entregable | Depende de |
|---|---|---|
| [001](../specs/001-deployment-spike/spec.md) | Viabilidad técnica y despliegue gratuito | Ninguna |
| [002](../specs/002-foundation/spec.md) | Fundamentos, navegación y autenticación | 001 |
| [003](../specs/003-restaurant-configuration/spec.md) | Mesas, horarios y cierres: base de dominio | 002 |
| [004](../specs/004-booking-engine/spec.md) | Motor de disponibilidad y reservas | 003 |
| [005](../specs/005-calendar-reservations/spec.md) | Calendario y gestión de reservas | 004 |
| [006](../specs/006-recurring-bookings/spec.md) | Reservas recurrentes | 004, 005 |
| [007](../specs/007-public-booking/spec.md) | Portal público Casa Oliva | 004, 005 |
| [008](../specs/008-floor-plan/spec.md) | Plano interactivo de mesas | 004, 005 |
| [009](../specs/009-restaurant-admin/spec.md) | Administración de mesas, horarios y contacto | 004, 008 |
| [010](../specs/010-dashboard/spec.md) | Dashboard operativo | 004, 005, 008, 009 |
| [011](../specs/011-final-validation/spec.md) | Validación y entrega | 001–010 |

Si falta tiempo, priorizar calendario, motor sin solapes y recurrencia. No sacrificar integridad ni seguridad. Simplificar detalles ornamentales previa decisión registrada, no eliminar requisitos obligatorios.
