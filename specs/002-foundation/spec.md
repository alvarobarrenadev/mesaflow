# 002 · Fundamentos, navegación y autenticación

## Objetivo y alcance
Construir base de producción y shell del panel, autenticación y grupos; no implementar reservas aún.

Dependencias: 001. Requisitos: R01 R18.

## F01 Autenticación (R01)

Login con nombre de usuario y contraseña (no login por correo para evitar backend adicional); errores genéricos. Sin registro público. Sesión nativa, logout por POST, rutas privadas protegidas. Personal y administrador son grupos de Django. Perfil: ver nombre/email/rol; editar nombre/email propio opcional dentro de R15, no roles ni contraseñas desde SPA. Alta y cambio de contraseña por comando/admin protegido.

## Criterios de aceptación
| ID | Dado / cuando | Entonces | Requisitos / pruebas |
|---|---|---|---|
| AC01 | Personal válido inicia sesión y recarga | Sesión persistente; logout invalida; anónimo no accede | R01/R18 T01–02 |

Los criterios que dependen de una spec posterior se registran como pendientes de integración, nunca como superados. Respetar las reglas globales; no extender alcance.
