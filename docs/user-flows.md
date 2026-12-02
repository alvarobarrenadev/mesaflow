# Flujos y estados

## Público: reserva

1. Abrir `/reservar` (o `/`); solicitar disponibilidad para fecha y comensales.
2. Seleccionar hora y continuar. Validar selección al cambiar fecha/personas; limpiar hora obsoleta.
3. Introducir contacto; mostrar resumen. Generar una clave de idempotencia aleatoria para ese intento; mantenerla al reintentar sin cambiar payload.
4. POST público con CSRF. Django valida y asigna mesa en transacción.
5. 201: referencia y confirmación. Reintento idempotente: misma referencia; no crear duplicados. 409: actualizar disponibilidad y regresar al paso 1. 400: mostrar errores por campo. 429/503: mensaje y reintento prudente; no afirmar que falló si respuesta incierta, reusar clave.
6. Tras recarga de la confirmación no recuperar datos personales desde URL/storage. Mostrar acceso al inicio; el usuario puede conservar su referencia.

## Personal

Login → dashboard → nueva reserva (desde listado/calendario/plano) → datos y disponibilidad → confirmar → detalle. Actualizar consultas de reservas, calendario, plano, disponibilidad y dashboard tras éxito. Edición incluye `version` para rechazar cambios simultáneos; 409 solicita recarga y revisión. Cancelar requiere diálogo y acción POST. Logout invalida sesión y limpia caché privada.

## Series

Formulario → activar recurrencia → elegir 2–8 → preview → lista de fechas y disponibilidad → confirmar (si todas aptas) → creación atómica → mostrar referencias. Si hay conflicto durante confirmación, cero inserciones; indicar ocurrencias conflictivas, recalcular. Editar o cancelar una ocurrencia no modifica las demás.

## Estados de reserva

| Desde | Acción | Hacia | Condición |
|---|---|---|---|
| Pendiente | Confirmar | Confirmada | Antes del fin previsto |
| Pendiente | Cancelar | Cancelada | No terminal |
| Pendiente | No asistió | No asistió | Desde inicio previsto |
| Confirmada | Registrar llegada | En curso | Dentro de [inicio, fin) |
| Confirmada | Cancelar | Cancelada | No terminal |
| Confirmada | No asistió | No asistió | Desde inicio previsto |
| En curso | Completar | Completada | Tras registrar llegada |

Pendiente no pasa directamente a en curso; confirmar primero. En curso no se cancela, se completa. No permitir reabrir terminales; no borrado. Pendiente/confirmada/en curso bloquean el intervalo planificado; cancelada/completada/no asistió liberan. Una reserva vencida no se cancela automáticamente: se resuelve manualmente, se muestra aviso operativo. No gestión de extensión de estancia ni walk-ins sin reserva. En curso después del fin planificado no bloquea nuevos intervalos fuera del suyo (limitación consciente del modelo de turnos); avisar al personal.

## Administración de capacidad

Admin → mesas u horarios → editar → comprobar impacto en reservas activas → guardar o 409 con referencias → resolver reservas y reintentar. No cancelación automática. Un cierre de día completo sigue el mismo flujo.
