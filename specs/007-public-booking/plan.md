# 007 · Plan técnico

## Lectura necesaria
`spec.md`, `tasks.md`, `../../docs/constitution.md` y los apartados pertinentes de `../../docs/design-system.md`, `../../docs/user-flows.md`, `../../docs/api-contract.md`, `../../docs/security.md`, `../../docs/business-rules.md`.

## Secuencia
1. Crear ruta pública y paso de selección con horarios reales y límite 6.
2. Implementar formulario contacto, privacidad y resumen; POST protegido CSRF e idempotente.
3. Mostrar confirmación sin PII en URL y recuperación de conflicto preservando datos en memoria.
4. Verificar E2E portal a panel, doble clic, concurrencia y errores; revisar mobile-first.

## Verificación
| ID | Caso | Resultado |
|---|---|---|
| T02 | Login/public POST sin CSRF, token inválido o sesión expirada | 403/401; no escritura |
| T13 | Reintento misma idempotency key y payload; payload cambiado | Misma entidad / 409 |
| T17 | Public API sin PII; staff no administra; PATCH campos indebidos | Sin filtración ni escalada |
| T19 | Portal 3 pasos -> reserva aparece en panel | Persistencia única |
| T20 | Conflicto entre selección y confirmación, doble clic | UX correcta; no duplicación |
| T23 | Rate limit y datos no válidos, notas HTML, límites API | 429/400, texto seguro |

Ejecutar los tests pertinentes a los entregables de esta spec; si requieren trabajo posterior, registrar dependencia y volver a ejecutarlos en integración. No inventar resultados. Actualizar `../../docs/progress.md`.
