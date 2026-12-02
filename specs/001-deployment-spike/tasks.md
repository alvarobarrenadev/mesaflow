# 001 · Tareas

Estado inicial: pendiente. Marcar solo con evidencia.

- [x] 001-T01 — Verificar y fijar última versión estable de Django (no 5.x), comprobar compatibilidades y preparar esqueleto React/Vite/TS y Django/DRF, PostgreSQL real de desarrollo y variables de entorno. ✅ 02/12/2026: Django 6.1.4, Python 3.13.18, PG 19; settings por entorno; ver progress.md.
- [x] 001-T02 — Crear health sin secretos, CSRF, login/me/logout y escritura privada temporal; configurar proxy Vite. ✅ 02/12/2026: health, csrf/login/me/logout, `/api/spike/notes/`, proxy Vite; 11 tests.
- [x] 001-T03 — Probar migración btree_gist, sesión, escritura, recarga y deep link SPA. ✅ 02/12/2026: migración btree_gist en PG 19, smoke same-origin local (13 comprobaciones).
- [x] 001-T04 — Verificar documentación vigente de Vercel/Neon y configurar despliegue same-origin; preparar fallback Render. ✅ 02/12/2026: `vercel.json` services + entrypoint; fallback Render documentado en deployment.md. Puntos no documentados por Vercel quedan por verificar en T05.
- [ ] 001-T05 — Con autorización, probar en entorno gratuito aislado y registrar evidencia; retirar endpoints/modelo temporal sin destruir datos ajenos. ⚠️ Parcial 02/12/2026: Neon PG 19 validado (migración, pooler+select_for_update, smoke HTTP). Vercel aplazado a 011. Retirada del spike en 002-T02.
- [x] 001-T06 — Ejecutar y registrar pruebas de `plan.md`; comprobar criterios de `spec.md` y dependencias pendientes. ✅ T22 local y contra Neon; T22 en Vercel pendiente de integración en 011.
- [x] 001-T07 — Revisar cambios, actualizar progreso/decisiones y comunicar gate y bloqueos. ✅ Gate G001 parcial registrado en progress.md.
