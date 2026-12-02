# MesaFlow

**Sistema full stack de gestión de reservas para restaurantes.**

MesaFlow es una aplicación web diseñada para digitalizar y optimizar la gestión de reservas de Casa Oliva, un restaurante ficticio especializado en cocina mediterránea contemporánea.

La aplicación centraliza las reservas, la disponibilidad de las mesas, los horarios de apertura y la ocupación del restaurante, proporcionando al personal las herramientas necesarias para gestionar su actividad diaria desde un único lugar.

Además, incorpora un portal público desde el que los clientes pueden consultar la disponibilidad y reservar una mesa sin necesidad de registrarse.

## Características principales

### Panel de gestión

- **Dashboard:** estadísticas de reservas, comensales, ocupación y distribución de reservas por franjas horarias.
- **Calendario interactivo:** visualización diaria, semanal y mensual de las reservas.
- **Gestión de reservas:** creación, edición, búsqueda, filtrado y cancelación de reservas.
- **Plano interactivo:** representación visual de las mesas del restaurante y su disponibilidad en función de la fecha y hora seleccionadas.
- **Asignación automática de mesas:** selección de la mesa disponible que mejor se ajuste al número de comensales.
- **Prevención de solapamientos:** control de conflictos entre reservas mediante validaciones, transacciones y restricciones de base de datos.
- **Reservas recurrentes:** creación de series semanales con comprobación de disponibilidad en todas las fechas.
- **Gestión de mesas:** administración de capacidades, zonas y disponibilidad.
- **Horarios y disponibilidad:** configuración de turnos, días de apertura, duración de las reservas y cierres excepcionales.
- **Autenticación y autorización:** acceso restringido al personal autorizado mediante el sistema de autenticación de Django.

### Portal público

- Consulta de disponibilidad de mesas.
- Selección de fecha, hora y número de comensales.
- Reserva online sin necesidad de crear una cuenta.
- Confirmación automática de reservas.
- Generación de referencias de reserva.
- Diseño responsive adaptado a dispositivos móviles.

## Stack tecnológico

### Frontend

| Tecnología | Propósito |
|---|---|
| React | Desarrollo de interfaces de usuario |
| TypeScript | Tipado estático |
| Vite | Entorno de desarrollo y compilación |
| SASS/SCSS | Estilos y sistema de diseño |
| React Router | Navegación entre páginas |
| TanStack Query | Gestión del estado del servidor y peticiones HTTP |
| FullCalendar | Calendario interactivo de reservas |
| Chart.js | Visualización de estadísticas |
| Lucide React | Iconografía |
| pnpm | Gestión de dependencias |

### Backend

| Tecnología | Propósito |
|---|---|
| Python | Lenguaje de programación |
| Django (última versión estable) | Framework backend |
| Django REST Framework | Desarrollo de la API REST |
| Django ORM | Acceso y gestión de datos |
| Django Auth | Autenticación y autorización |
| PostgreSQL | Base de datos relacional |
| Psycopg | Conexión con PostgreSQL |

### Testing

| Tecnología | Propósito |
|---|---|
| Pytest | Pruebas unitarias y de integración |
| pytest-django | Pruebas específicas de Django |
| Vitest | Pruebas del frontend |
| Playwright | Pruebas end-to-end |

### Infraestructura prevista

| Tecnología | Propósito |
|---|---|
| Vercel | Alojamiento y despliegue |
| Neon | Base de datos PostgreSQL en la nube |
| Git | Control de versiones |
| GitHub | Repositorio de código |

## Arquitectura

MesaFlow sigue una arquitectura cliente-servidor con separación entre frontend y backend, organizados dentro de un único repositorio.

El frontend está desarrollado con React y TypeScript y se comunica con el backend mediante una API REST construida con Django REST Framework.

El backend sigue una arquitectura de monolito modular, separando las diferentes responsabilidades del sistema en aplicaciones Django independientes dentro del mismo proyecto.

La lógica de negocio, la validación de datos, la gestión de disponibilidad y las operaciones sobre la base de datos se centralizan en el backend, garantizando la consistencia de la información independientemente del origen de las peticiones.

```text
React + TypeScript
        │
        │ HTTP / JSON
        ▼
Django REST Framework
        │
        ▼
Django · Lógica de negocio
        │
        ▼
Django ORM
        │
        ▼
PostgreSQL
```

## Estructura del proyecto

```text
mesaflow/
├── backend/       # Backend y API REST
│   ├── config/    # Configuración de Django
│   ├── apps/      # Módulos de negocio
│   └── tests/     # Pruebas automatizadas
├── frontend/      # Aplicación React
├── e2e/           # Pruebas end-to-end con Playwright
├── design/        # Referencia visual del producto
├── docs/          # Documentación técnica y funcional
├── specs/         # Especificaciones de desarrollo
├── AGENTS.md
├── CLAUDE.md
└── README.md
```

## Modelo de datos

El sistema se organiza alrededor de las siguientes entidades:

- **User:** usuarios del panel de gestión.
- **Table:** mesas del restaurante, capacidad y zona.
- **Booking:** reservas y datos de los clientes.
- **Availability:** horarios de apertura y turnos.
- **Closure:** cierres excepcionales del restaurante.
- **RecurringBooking:** series de reservas recurrentes.
- **RestaurantSettings:** configuración operativa del restaurante.

## Seguridad e integridad de datos

La arquitectura de MesaFlow contempla:

- Autenticación mediante sesiones de Django.
- Protección CSRF.
- Control de acceso basado en permisos.
- Validación de datos en el servidor.
- Protección de los endpoints privados.
- Prevención de reservas duplicadas.
- Control de concurrencia.
- Transacciones atómicas para reservas recurrentes.
- Restricciones de integridad en PostgreSQL.
- Gestión segura de credenciales mediante variables de entorno.
- Separación entre los entornos de desarrollo, pruebas y producción.

## Puesta en marcha en local

### Requisitos

- Python 3.13
- PostgreSQL 15 o superior; el proyecto se desarrolla con PostgreSQL 19
- Node.js 26 y pnpm

### 1. Base de datos

Crea la base de datos local. Con un rol de PostgreSQL que coincide con tu usuario del sistema se conecta por socket y no necesita contraseña:

```bash
createdb mesaflow
```

### 2. Backend

```bash
cd backend
python3.13 -m venv .venv
.venv/bin/pip install -r requirements-dev.txt
cp .env.example .env
```

Edita `backend/.env` y sustituye `SECRET_KEY` por una clave propia. Puedes generarla así:

```bash
.venv/bin/python -c "import secrets; print(secrets.token_urlsafe(50))"
```

Aplica las migraciones, carga los datos de demostración y arranca el servidor:

```bash
.venv/bin/python manage.py migrate
.venv/bin/python manage.py seed_demo --bookings
.venv/bin/python manage.py runserver
```

`seed_demo` crea las 12 mesas. Con `--bookings` añade reservas ficticias para los próximos 14 días. Se puede ejecutar varias veces: solo crea lo que falta y no modifica lo existente.

### 3. Frontend

En otra terminal:

```bash
cd frontend
pnpm install
pnpm dev
```

Vite redirige las peticiones `/api` al backend (`http://127.0.0.1:8000`), de modo que el navegador trabaja siempre con el mismo origen.

### 4. Crear una cuenta para el panel

No hay registro público ni contraseñas por defecto. Las cuentas se crean con el comando `create_staff`, desde la carpeta `backend`:

```bash
.venv/bin/python manage.py create_staff alvaro --email alvaro@example.com --first-name Álvaro --last-name Barrena --admin
```

1. El comando pide `Contraseña:` y después `Repite la contraseña:`. Lo que escribes no se ve en pantalla.
2. La contraseña debe superar los validadores de Django:
   - tener al menos 8 caracteres;
   - no ser una contraseña común;
   - no estar formada solo por números;
   - no parecerse al usuario ni al email.
3. Si todo va bien, aparece `Cuenta creada: alvaro (restaurant_admin)`.

Opciones:

- `--admin` asigna el rol de administración (`restaurant_admin`). Sin esta opción, la cuenta tiene el rol de personal de sala (`staff_restaurant`).
- Si repites el comando con un usuario existente, se actualizan sus datos, su rol y su contraseña.
- Sin terminal interactiva, la contraseña se lee de la variable de entorno `MESAFLOW_STAFF_PASSWORD`.

Una cuenta sin ninguno de los dos roles no puede entrar al panel. El admin de Django (`/admin/`) queda reservado a superusuarios.

### 5. Acceder

Abre <http://localhost:5173/login> e inicia sesión con el usuario y la contraseña que creaste. El portal público de reservas está en <http://localhost:5173/> y no necesita cuenta.

### Guía de demostración

1. **Portal público** (`/`): elige fecha, hora y comensales, completa los datos (ficticios) y anota la referencia.
2. **Reservas** (`/panel/reservas`): busca esa referencia, abre el detalle y cambia su estado.
3. **Calendario** (`/panel/calendario`): alterna día, semana y mes, y pulsa una hora libre para crear una reserva.
4. **Serie semanal:** en "Nueva reserva", activa la recurrencia. Si una fecha no está disponible, se indica y no se crea ninguna.
5. **Plano** (`/panel/plano`): cambia la hora para ver la ocupación y reserva desde una mesa libre.
6. **Dashboard** (`/panel`): sus contadores coinciden con los del plano en el mismo instante.
7. **Administración:** en Horarios, intenta cerrar un día con reservas. Se bloquea y se muestran las referencias afectadas. Requiere una cuenta creada con `--admin`.

### Pruebas

```bash
# Backend (crea y destruye su propia base de datos de test)
cd backend && .venv/bin/pytest

# Frontend
cd frontend && pnpm lint && pnpm test && pnpm build

# E2E con Playwright (usa la base de datos local mesaflow_e2e, Django en 8010 y la app en 4174)
cd frontend && pnpm exec playwright install chromium && pnpm test:e2e
```

Las pruebas nunca se ejecutan contra la base de datos de producción.

## Metodología de desarrollo

El proyecto se desarrolla siguiendo **Spec-Driven Development (SDD)**, una metodología que sitúa las especificaciones funcionales y técnicas como fuente de verdad durante todo el ciclo de desarrollo.

Cada funcionalidad dispone de tres documentos:

- `spec.md`: requisitos funcionales y criterios de aceptación.
- `plan.md`: diseño técnico y estrategia de implementación.
- `tasks.md`: tareas de desarrollo y validación.

Este enfoque facilita la trazabilidad de los requisitos, la consistencia arquitectónica, el mantenimiento del código y la verificación del comportamiento esperado mediante pruebas automatizadas.

## Diseño y experiencia de usuario

MesaFlow cuenta con una identidad visual inspirada en el sector gastronómico, combinando una estética cálida y minimalista con una interfaz de gestión profesional.

El panel privado prioriza la eficiencia operativa, mientras que el portal público ofrece una experiencia de reserva sencilla, elegante y accesible.

La aplicación utiliza un sistema de diseño consistente, componentes reutilizables y una interfaz adaptable a ordenadores, tablets y dispositivos móviles.

## Contexto académico

MesaFlow forma parte de los proyectos prácticos del módulo de Django del Máster en Desarrollo Full Stack de Conquer Blocks.

El proyecto tiene como objetivo aplicar conocimientos de desarrollo frontend y backend, arquitectura de software, APIs REST, bases de datos relacionales, autenticación, seguridad, lógica de negocio y pruebas automatizadas en un escenario que simula las necesidades reales de un restaurante.

## Estado del proyecto

Funcionalidad completa y validada en local. El despliegue de la demo está pendiente; los pasos están en [docs/deployment.md](docs/deployment.md), apartado 6.

## Autor

**Álvaro Barrena Revilla**

- Portfolio: [alvarobarrena.com](https://www.alvarobarrena.com/)
- GitHub: [github.com/alvarobarrenadev](https://github.com/alvarobarrenadev)