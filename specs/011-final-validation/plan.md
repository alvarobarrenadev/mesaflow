# 011 · Plan técnico

## Lectura necesaria
`spec.md`, `tasks.md`, `../../docs/constitution.md` y los apartados pertinentes de `../../docs/testing-strategy.md`, `../../docs/deployment.md`, `../../docs/security.md`, `../../docs/design-system.md`, `../../docs/product.md`.

## Secuencia
1. Auditar trazabilidad requisitos del máster y todos los AC; resolver regresiones.
2. Ejecutar suite completa, concurrencia, lint, typecheck, build y check --deploy.
3. Validar 390/768/1440 y teclado, errores, foco y contraste; corregir clipping.
4. Preparar README real, env example, seed y guía de demo; revisar secretos y dependencias.
5. Con permiso publicar demo gratuita, smoke real same-origin/DB, documentar cold start y restricciones; entregar evidencia o bloqueos.

## Verificación
| ID | Caso | Resultado |
|---|---|---|
| T21 | Responsive 390/768/1440, teclado y errores | Sin clipping global; foco y labels |
| T22 | Deploy smoke: SPA deep link, cookies, CSRF, DB y health | Funciona en mismo origen |
| T24 | Seed desde cero, rerun sin duplicar; constraints y migración | Reproducible |

Ejecutar los tests pertinentes a los entregables de esta spec; si requieren trabajo posterior, registrar dependencia y volver a ejecutarlos en integración. No inventar resultados. Actualizar `../../docs/progress.md`.
