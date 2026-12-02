# Seguridad y privacidad

## Autenticación y autorización

Django Auth, SessionMiddleware, DB sessions, CSRF. No JWT. `sessionid` HttpOnly, Secure en producción, SameSite=Lax, Path=/, sin Domain. CSRF token mediante GET `/api/auth/csrf/` con `get_token`, cookie y token en JSON; HttpOnly cookie CSRF opcional/recomendado, cliente usa token en memoria. `X-CSRFToken` en escrituras. Reobtener token tras login (rotación) y logout. Proteger explícitamente login y POST público anónimos con `csrf_protect` (DRF SessionAuthentication por sí sola no exige CSRF a anónimos). Usar vista Django o decoración de dispatch y probar. No usar csrf_exempt para arreglar proxy.

DRF default permission IsAuthenticated, excepción pública explícita. Personal autenticado y grupo autorizado. Admin para mesas/horarios/contacto; personal para reservas; perfil solo propio. Controlar permisos backend, no solo ocultar UI. Django admin opcional, solo superusuario, sin editar modelos críticos saltando servicios. Sesiones caducan (8 h propuesta), logout por POST. Respuestas auth normalizadas 401/403, sin revelar existencia de usuarios.

## Protección de entradas y datos

Validaciones estrictas, serializadores allowlist, no mass assignment. ORM parametrizado, texto renderizado por React sin dangerouslySetInnerHTML. Límites de longitud/paginación/rango/recurrencia. CSP razonable tras validar librerías, frame-ancestors none, nosniff, Referrer-Policy; HTTPS, DEBUG=False, hosts explícitos, HSTS solo tras verificar HTTPS. No `ALLOWED_HOSTS=*` ni CORS wildcard en producción. Proxy de confianza debe preservar host/origin o configurar hosts/origins de forma exacta; validar cabecera proto solo si la plataforma la establece y elimina input no confiable.

Público: GET disponibilidad solo horarios, POST devuelve referencia/fecha/hora/personas/estado; no lookup ni listado público de reservas. No email/telefono/notes en URL, logs o respuestas públicas. No registrar bodies ni secrets. Interfaz demo advierte usar datos ficticios; no captar datos reales. No cuenta pública de admin ni credenciales en README; acceso del evaluador por canal privado. Datos de demo aislados de cuentas personales. Si se habilita demo editable abierta, requiere entorno separado y aprobación (fuera del MVP).

## Abuso y límites

Rate limit de login y creación pública mediante control de plataforma si gratuito y verificable o contador DB por ventana (alcance mínimo, claves hash con secret, sin IP cruda, caducidad y limpieza por comando). No confiar en X-Forwarded-For arbitrario; resolver IP solo con cabeceras documentadas por proveedor; combinar límite global si no hay IP fiable. Valores iniciales propuestos: login 10/5 min por clave; público POST 10/10 min por clave, global 60/10 min; 429 con Retry-After. No usar locmem como garantía en múltiples funciones. Registrar eventos de abuso sin PII. No CAPTCHA de pago. CSRF no sustituye rate limit.

## Secretos y entornos

`.env.example` sin valores reales; .gitignore env, credenciales, builds, DB dumps. Secretos diferentes local/preview/demo; CI usa PostgreSQL efímero. No env VITE_ con secretos. TLS a DB y rol con privilegios mínimos compatibles; migraciones explícitas. No acceso DB desde frontend. No test/seed destructivo en demo publicada. No habilitar gasto. Revisar dependencias y secretos antes de publicar. Minimizar datos, permitir borrar datos demo solo por operador con backup/confirmación; no prometer cumplimiento RGPD de producción.
