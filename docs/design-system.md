# Sistema de diseño y referencia UI

Referencia aprobada: `design/MesaFlow Panel.dc.html` (ZIP final, no primera versión). Utilizar como referencia de composición, tipografía, densidad y componentes; no copiar `support.js` ni DCLogic. No se ha validado navegación real en navegador; revisar implementación en Playwright y manualmente.

## Tokens

- Principal #234438, salvia #A8B5A2, fondo #F6F5F0, superficies #FFFFFF, texto #202923, bordes cálidos #E4E1D6.
- Manrope en panel y cuerpo, Cormorant Garamond para encabezados del portal. Cargar fuentes de forma local si licencias lo permiten; fallbacks sans/serif.
- Estado reserva: pendiente ámbar, confirmada verde, en curso azul, completada gris, cancelada rojo, no asistió gris/rojo. Plano: disponible verde, reservada ámbar, ocupada azul (ZIP final), desactivada gris. Siempre mostrar texto/leyenda, no solo color.
- SCSS: variables/tokens CSS, mixins responsive, componentes; evitar estilos inline generalizados.

## Rutas y pantallas

| Ruta React | Pantalla | Componentes principales |
|---|---|---|
| `/` y `/reservar` | Portal Casa Oliva | Stepper, fecha, personas, horas, contacto, confirmación |
| `/login` | Login personal | Formulario, mostrar contraseña, error |
| `/panel` | Dashboard | KPIs, selector fecha/hora, barras, próximos |
| `/panel/calendario` | Calendario | FullCalendar, filtros, detalle |
| `/panel/reservas` | Listado | Búsqueda, filtros, tabla, paginación |
| `/panel/plano` | Plano | Zonas, mesas/sillas, leyenda, detalle |
| `/panel/mesas` | Gestión de mesas | Tabla, formulario, advertencias; admin |
| `/panel/horarios` | Horarios | Días/turnos, duración, intervalo, cierres; admin |
| `/panel/configuracion` | Configuración | Contacto admin, perfil propio |

Formularios de creación/edición y detalle en panel lateral; modal de confirmación destructiva. Permitir cerrar con Escape si no hay confirmación en curso, retornar foco al disparador y advertir si hay cambios sin guardar. Errores del servidor inline. Guardado deshabilitado al enviar; no actualizar optimistamente reservas críticas.

## Responsive

Desktop sidebar de referencia ~260 px; tablet y móvil sidebar off-canvas real, sin margen residual. Dashboard 4/2/1 columnas según ancho; tablas scroll interno o tarjetas, calendario día por defecto en móvil si es primera visita. Plano por zonas con CSS Grid que se adapta al número de mesas; no requiere exactitud arquitectónica. Portal mobile-first, CTA accesible, pasos claros, resumen legible. Revisar 390/768/1440 px y zoom 200%.

## Correcciones frente al prototipo

No usar fecha fija 25/11/2026, duración constante en JS, selección de mesa por capacidad sin conflicto, reservas públicas aisladas, cierre que no afecta disponibilidad, recurrencia que crea solo una fila, aforo fijo 40, usuario simulado, max 10 personas o filtros/navegación incorrectos. Horarios iniciales del briefing prevalecen sobre demo del ZIP (comida cierra 16:30, cena también domingo). El ZIP representa 8+4 mesas y estado ocupado azul; se adoptan esas decisiones visuales. Portal sin fotografía es aceptable: no añadir una dependencia de imágenes externas. Ajustes de marca descartados; contacto editable y aforo derivado.

El HTML se conserva únicamente como referencia estática de diseño; su script auxiliar y las imágenes del exportador no forman parte del paquete. No ejecutar el prototipo ni leer el HTML entero automáticamente. Consulta solo las secciones visuales relevantes a la spec activa.
