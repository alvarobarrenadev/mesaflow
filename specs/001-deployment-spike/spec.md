# 001 · Viabilidad técnica y despliegue gratuito

## Objetivo y alcance
Validar stack mínimo sin implementar negocio. La prueba publicada requiere autorización y cuentas gratuitas.

La última versión estable de Django es obligatoria al inicializar; verificar en https://www.djangoproject.com/download/ (6.1.3 a 26/11/2026). No usar 5.x ni versiones preliminares. Fijar versión exacta y comprobar compatibilidad de Python, DRF, PostgreSQL y despliegue; si hay bloqueo, documentarlo sin degradar Django.

Dependencias: Ninguna. Requisitos: R17 R18.

## Criterios de aceptación
| ID | Dado / cuando | Entonces | Requisitos / pruebas |
|---|---|---|---|
| G001 | Spike local y demo autorizada | Sesión, CSRF, escritura PostgreSQL, migración y deep link funcionan; coste cero verificado | T22 |

Los criterios que dependen de una spec posterior se registran como pendientes de integración, nunca como superados. Respetar las reglas globales; no extender alcance.
