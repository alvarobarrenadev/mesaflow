# 009 · Plan técnico

## Lectura necesaria
`spec.md`, `tasks.md`, `../../docs/constitution.md` y los apartados pertinentes de `../../docs/design-system.md`, `../../docs/api-contract.md`, `../../docs/business-rules.md`, `../../docs/permissions.md`, `../../docs/data-model.md`.

## Secuencia
1. Exponer endpoints protegidos que utilizan servicios de 003/004.
2. Crear gestión de mesas con códigos, zonas fijas, capacidad y activación; advertir conflictos.
3. Crear edición de horarios, duración, intervalos y cierres; sin alterar reservas existentes.
4. Crear configuración de contacto y perfil; aforo derivado y marca fija.
5. Verificar permisos, conflictos 409 sin cambios, coherencia portal/plano y actualización de caché.

## Verificación
| ID | Caso | Resultado |
|---|---|---|
| T15 | Cambio horario/mesa/cierre incompatible con futura | 409; sin cambios |
| T17 | Public API sin PII; staff no administra; PATCH campos indebidos | Sin filtración ni escalada |

Ejecutar los tests pertinentes a los entregables de esta spec; si requieren trabajo posterior, registrar dependencia y volver a ejecutarlos en integración. No inventar resultados. Actualizar `../../docs/progress.md`.
