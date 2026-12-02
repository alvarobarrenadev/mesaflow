# 002 · Plan técnico

## Lectura necesaria
`spec.md`, `tasks.md`, `../../docs/constitution.md` y los apartados pertinentes de `../../docs/architecture.md`, `../../docs/security.md`, `../../docs/permissions.md`, `../../docs/data-model.md`, `../../docs/design-system.md`, `../../docs/api-contract.md`.

## Secuencia
1. Consolidar estructura, dependencias fijadas, settings y CI local.
2. Crear auth, grupos y comandos de alta con Django nativo; eliminar artefactos spike.
3. Implementar cliente HTTP, CSRF, Router, layout privado, login y logout.
4. Verificar permisos de ruta y API, expiración, recarga y errores.

## Verificación
| ID | Caso | Resultado |
|---|---|---|
| T01 | Login correcto/incorrecto, logout, anónimo y usuario sin grupo | Acceso solo autorizado |
| T02 | Login/public POST sin CSRF, token inválido o sesión expirada | 403/401; no escritura |

Ejecutar los tests pertinentes a los entregables de esta spec; si requieren trabajo posterior, registrar dependencia y volver a ejecutarlos en integración. No inventar resultados. Actualizar `../../docs/progress.md`.
