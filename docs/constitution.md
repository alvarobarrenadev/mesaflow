# Constitución del proyecto

1. **Alcance fijo:** Casa Oliva, un restaurante, Interior/Terraza. No personalización, multiempresa, pagos, correo real, editor de planos ni funciones no aprobadas.
2. **Integridad antes de interfaz:** Django/PostgreSQL deciden disponibilidad, autorización, transiciones y asignación. Todas las mutaciones relacionadas con capacidad comparten disciplina transaccional; PostgreSQL real en pruebas críticas.
3. **SDD:** una spec activa a la vez. Leer `spec.md` → `plan.md` → `tasks.md`, implementar, probar y registrar evidencia. No replantear el producto ni añadir dependencias por comodidad.
4. **Economía de contexto:** leer los documentos globales indicados por la spec activa y abrir únicamente los apartados relevantes. No cargar todo el repositorio, prototipo o specs futuras en cada turno. Los requisitos académicos ya están en `product.md`.
5. **Diseño:** referencia visual aprobada; la lógica simulada no es código de producción. Prevalecen los requisitos SDD sobre las incoherencias del HTML.
6. **Seguridad:** sesiones Django + CSRF, sin secretos ni datos reales; entornos y DB de pruebas aislados. No desactivar protecciones para corregir despliegue.
7. **Coste:** 0 €; verificar límites antes de usar proveedores. Sin contratación, push, publicación o mutación de infraestructura externa sin autorización expresa.
8. **Calidad pragmática:** no sobreingeniería, no mocks para restricciones/concurrencia reales. No inventar resultados. Registrar bloqueos y desviaciones. Mantener código/API en inglés, interfaz en español.

## Definition of Done

Criterios de la spec verificados, tareas cerradas solo con evidencia, pruebas afectadas ejecutadas, lint/typecheck/build cuando corresponda, migraciones versionadas, sin regresiones conocidas ni violaciones de seguridad. Actualizar `progress.md` y `decisions.md` si corresponde. Si falla un gate, no pasar a la siguiente spec como si estuviera completado.
