# Permisos

Matriz normativa complementaria a `security.md` y `api-contract.md`. Aplicar en backend, no solo en rutas React. Administrador implica grupo autorizado; no equivale automáticamente a superusuario.

| Operación | Anónimo | Personal | Administrador |
|---|---|---|---|
| Consultar disponibilidad pública / crear online | Sí | Sí | Sí |
| Login / CSRF | Sí | Sí | Sí |
| Perfil propio / logout | No | Sí | Sí |
| Listar, ver, crear, editar, cancelar reservas y cambiar estados | No | Sí | Sí |
| Crear series recurrentes | No | Sí | Sí |
| Calendario, plano, estadísticas y lectura de mesas/horarios | No | Sí | Sí |
| Alta, edición y desactivación de mesas; modificar horarios/cierres | No | No | Sí |
| Editar contacto de Casa Oliva | No | No | Sí |
| Gestión de cuentas | No | No | Fuera de SPA: operador mediante comando/admin restringido |

Usuario autenticado sin grupo autorizado no accede al panel. Nunca exponer PII en API pública. Los estados de una reserva limitan las acciones incluso para administrador; ver BR07. Los modelos críticos no se editan directamente desde Django admin si se omiten servicios de dominio.
