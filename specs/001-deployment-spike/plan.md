# 001 · Plan técnico

## Lectura necesaria
`spec.md`, `tasks.md`, `../../docs/constitution.md` y los apartados pertinentes de `../../docs/architecture.md`, `../../docs/deployment.md`, `../../docs/security.md`, `../../docs/testing-strategy.md`.

## Secuencia
1. Verificar última versión estable de Django, compatibilidad de Python, DRF, psycopg y plataforma; fijar versiones y registrar evidencia. Preparar esqueleto React/Vite/TS y Django/DRF, PostgreSQL real de desarrollo y variables de entorno.
2. Crear health sin secretos, CSRF, login/me/logout y escritura privada temporal; configurar proxy Vite.
3. Probar migración btree_gist, sesión, escritura, recarga y deep link SPA.
4. Verificar documentación vigente de Vercel/Neon y configurar despliegue same-origin; preparar fallback Render.
5. Con autorización, probar en entorno gratuito aislado y registrar evidencia; retirar endpoints/modelo temporal sin destruir datos ajenos.

## Verificación
| ID | Caso | Resultado |
|---|---|---|
| T22 | Deploy smoke: SPA deep link, cookies, CSRF, DB y health | Funciona en mismo origen |

Ejecutar los tests pertinentes a los entregables de esta spec; si requieren trabajo posterior, registrar dependencia y volver a ejecutarlos en integración. No inventar resultados. Actualizar `../../docs/progress.md`.
