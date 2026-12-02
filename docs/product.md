# MesaFlow — producto

## Objetivo

MesaFlow es una aplicación full stack que permite a Casa Oliva gestionar sus reservas sin duplicidades y ofrece a sus clientes una experiencia de reserva online. El proyecto complementa el CRM del máster: demuestra reglas de negocio temporales, concurrencia, API y UI interactiva.

## Actores

- Cliente anónimo: consulta disponibilidad, introduce contacto y recibe referencia de confirmación. No tiene cuenta ni acceso a datos de terceros.
- Personal: consulta y gestiona reservas, calendario y plano; registra estados.
- Administrador: capacidades del personal, gestión de mesas y horarios, configuración de contacto, gestión de usuarios mediante comandos o Django admin restringido.

## Alcance congelado

Casa Oliva, identidad visual fija, zona horaria Europe/Madrid, zonas Interior y Terraza, 12 mesas de demostración (8 interior y 4 terraza según ZIP final), 44 plazas iniciales. Mesas CRUD limitado a alta/edición/desactivación; sin borrado físico. Horarios y reglas de reserva ajustables. Turnos comida/cena. Máximo 6 comensales por reserva; una sola mesa. Recurrencia semanal de 2–8 ocurrencias incluyendo la primera. Confirmación online automática. Español de España, calendario de lunes a domingo, formato 24h.

## Fuera de alcance

Multi-tenant, personalización de marca, nuevas zonas, múltiples locales, pagos, cartas, pedidos, cuentas de clientes, autoservicio de edición/cancelación pública, lista de espera, emails/SMS/WhatsApp, tiempo real por sockets, IA, unión de mesas, editor de plano, permisos personalizados por usuario, gestión laboral, informes avanzados. No prometer disponibilidad operativa real 24/7 con hosting gratuito.

## Éxito

Requisitos del máster (p. 5): calendario de disponibilidad, evitar solapamientos, reservas recurrentes. Panel de gestión elegido como extra; notificaciones reales descartadas. Las reservas públicas y manuales comparten una sola base de datos y servicio de dominio. Demostración completa con datos ficticios y evidencia de pruebas sobre PostgreSQL.

## Requisitos de producto

Prioridad P0 = necesaria para integridad/requisitos académicos; P1 = alcance aprobado para demo, después del núcleo; P2 = no implementar salvo revisión formal. P1 no es permiso para ampliar funcionalidades.

| ID | Prioridad | Requisito | Actor |
|---|---|---|---|
| R01 | P0 | Login/logout de personal, sesión y permisos | Personal/admin |
| R02 | P0 | Consultar disponibilidad por fecha, personas y horario | Todos |
| R03 | P0 | Crear reservas manuales y online, asignación compatible automática | Todos |
| R04 | P0 | No permitir solapamientos incluso con peticiones concurrentes | Sistema |
| R05 | P0 | Calendario diario, semanal y mensual con filtros | Personal |
| R06 | P0 | Crear series semanales atómicas, vista previa y conflicto por fecha | Personal |
| R07 | P0 | Editar datos de reserva y cancelar sin borrar historial | Personal |
| R08 | P0 | Gestionar transición de estados y llegada | Personal |
| R09 | P0 | Gestionar mesas, capacidad y actividad | Admin |
| R10 | P0 | Horarios por día/turno, duración, intervalo y cierres | Admin |
| R11 | P1 | Dashboard con estadísticas y próximas reservas | Personal |
| R12 | P1 | Plano dinámico de mesas por zona y fecha/hora | Personal |
| R13 | P1 | Portal público de tres pasos, confirmación y errores | Cliente |
| R14 | P1 | Listado, búsqueda, filtros y paginación | Personal |
| R15 | P1 | Datos de contacto del restaurante y perfil básico | Admin/personal |
| R16 | P1 | Responsive, teclado, contraste, estados vacíos y errores | Todos |
| R17 | P0 | PostgreSQL real, migraciones, pruebas automatizadas y despliegue demo | Desarrollador |
| R18 | P0 | Protección CSRF, control de acceso, privacidad y secretos | Sistema |

## No funcionales

- Sin dependencias de pago obligatorias; uso académico no comercial. Revalidar límites del hosting antes de desplegar.
- UI utilizable a 390, 768 y 1440 px; sin scroll horizontal global. Calendario/tabla pueden tener scroll interno con alternativa de lista.
- Accesibilidad: WCAG 2.2 AA como objetivo de diseño, sin afirmar certificación; foco visible, campos etiquetados, acciones con nombre, estado no basado solo en color.
- Fechas y consultas con zona del restaurante, timestamps conscientes de zona, API ISO 8601.
- Errores no exponen trazas, credenciales ni datos personales. Las operaciones inválidas no modifican datos.
- Consultas paginadas, rangos de calendario acotados, no N+1. Sin objetivo de latencia ficticio; medir cold start y latencia de demo.
- No usar datos de producción en desarrollo ni en CI. Demostración reproducible con seed válido y datos sintéticos.

## Requisitos académicos incorporados

Fuente: *DJANGO — Relación de proyectos propuestos a desarrollar*, apartado 4 "Gestor de Reservas", p. 5. El PDF no es necesario para implementar el proyecto. Su objetivo es reservar recursos (pistas deportivas o salas como ejemplos); MesaFlow adapta el recurso a una mesa. Modelos sugeridos, no obligatorios: `Resource`, `Booking`, `Availability`, `User`; aquí `Table` sustituye a `Resource`.

| Requisito original obligatorio | Adaptación | Spec y aceptación |
|---|---|---|
| Calendario de disponibilidad | Consultar franjas y calendario del personal | 004 / 005; AC02, AC08 |
| Evitar solapamiento de reservas | Validación de intervalos, transacciones y constraint PostgreSQL | 004; AC03, AC04 |
| Reservas recurrentes | Series semanales atómicas | 006; AC06, AC07 |

Extras opcionales originales: notificaciones de reserva/cancelación (no incluidas) y panel de gestión para admins (incluido). No se introducen requisitos de otros proyectos del PDF.
