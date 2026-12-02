# MesaFlow — instrucciones para agentes

Aplicación académica para Casa Oliva. React/Vite/TypeScript/SCSS + Django/DRF/PostgreSQL. Sin código de producción inicial.

## Inicio y lectura selectiva

1. Lee `docs/constitution.md`, `docs/product.md`, `docs/roadmap.md` y `docs/progress.md` al iniciar o retomar trabajo.
2. Abre solo la spec activa: `spec.md`, `plan.md`, `tasks.md`. Consulta los documentos globales indicados por su plan, únicamente los apartados necesarios. No leas todas las specs de golpe.
3. `docs/business-rules.md`, `data-model.md`, `security.md`, `permissions.md` y `api-contract.md` son contratos compartidos; no los contradigas. Si hay ambigüedad material, registra en `docs/decisions.md` antes de implementar. No improvises nuevas funcionalidades.
4. Para UI consulta `docs/design-system.md` y las secciones relevantes de `design/MesaFlow Panel.dc.html`; no copies su lógica simulada. No es necesario leer todo el HTML ni ejecutar el exportador. No existe carpeta de referencias académicas: los requisitos del máster ya están en `docs/product.md`.

## Trabajo

- Primera spec: `specs/001-deployment-spike/`. Ejecuta sus tareas locales y solicita autorización antes de probar en la nube. No uses servicios de pago, no hagas push ni despliegues sin permiso.
- Usa obligatoriamente la última versión estable de Django al inicializar (6.1.3 a 26/11/2026; no Django 5.x ni versiones preliminares). Verifica la versión oficial antes de instalar y fíjala junto con las dependencias compatibles. Python 3.12 o superior compatible con el despliegue; preferencia 3.12. No rebajar Django sin autorización del usuario. pnpm con lockfile. No JWT, Redux, Tailwind, HTMX, Next.js ni infraestructura innecesaria.
- Implementa una spec a la vez, tests de reglas críticas antes o junto al código. No testear producción; usa PostgreSQL real. Django y DB son fuente de verdad, no React.
- Marca tareas con resultados reales, actualiza progreso/decisiones y detente al cerrar la spec o encontrar un bloqueo material. No repitas planificación global. No inventes resultados, ni alteres especificaciones para que encajen con bugs.
- Código y API en inglés, interfaz en español de España. Consulta la constitución para Definition of Done.
