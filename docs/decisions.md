# Registro de decisiones

| ID | Decisión | Motivo |
|---|---|---|
| D01 | Casa Oliva fijo, no multi-tenant ni personalización marca | Usuario descartó complejidad extra |
| D02 | React/Vite/TS/SCSS + Django/DRF/PG | Acuerdo arquitectura, portfolio |
| D03 | Vercel+Neon, fallback Render; spike previo | Usuario no quiere pagar |
| D04 | Seed 8 interior + 4 terraza, 44 plazas, ocupado azul | ZIP final difiere briefing 10+2 y rojo; adoptar diseño final |
| D05 | Horarios briefing 13–16:30 y 20–23:30 mar–dom | ZIP final 16:00 y domingo sin cena; prevalece acuerdo previo |
| D06 | Contacto editable, marca/zonas fijas, aforo derivado | Reducir alcance manteniendo configuración útil |
| D07 | Singleton lock + GiST parcial, PG real | Priorizar integridad con implementación pequeña |
| D08 | Horizonte público 30 días, personal 90; slots 15/30/60; duración 60/90/120 | Defaults propuestos para acotar calendario y carga; no UI de políticas avanzadas |
| D09 | Usuario login por username; admin crea cuentas fuera SPA | Menor alcance, auth nativa |
| D10 | Recurrencia 2–8, auto mesa variable, sin edición de serie | Cumplir requisito sin motor complejo |
| D11 | Terminales liberan; en curso solo bloquea intervalo planificado; sin gestión de overruns | Simplificación académica documentada, aviso de vencida |
| D12 | CSRF también anónimo; same-origin; idempotencia y versionado | Evitar duplicidades y fallos de seguridad |
| D13 | Sin foto obligatoria portal ni notificaciones externas | Mantener diseño y alcance |
| D14 | Solo cierre excepcional día completo; capacidad 2/4/6 | Reducir complejidad y reproducir demo |
| D15 | No registro ni cancelación pública; datos demo sintéticos | Privacidad y alcance |
| D16 | Último Django estable al inicializar (6.1.3 a 26/11/2026), no 5.x | Requisito explícito del usuario; fijar versión y verificar compatibilidad en 001 |

D01–D03 y D16 reflejan decisiones del usuario. Las demás son decisiones de especificación propuestas para cerrar ambigüedades; revisar antes de implementación si el propietario quiere cambiarlas. No cambiar en silencio. Añadir fecha, razón y consecuencias a decisiones futuras.
