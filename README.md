# MesaFlow

**Full-stack booking management system for restaurants.**

MesaFlow is a web application that digitizes and streamlines booking management for Casa Oliva, a fictional restaurant specializing in contemporary Mediterranean cuisine.

It brings together bookings, table availability, opening hours and occupancy, so the staff can run their daily work from a single place.

It also includes a public portal where customers can check availability and book a table without signing up.

The user interface is in Spanish (Spain); the code and the API are in English.

## Main features

### Management panel

- **Dashboard:** statistics on bookings, guests, occupancy and bookings per time slot.
- **Interactive calendar:** daily, weekly and monthly views of the bookings.
- **Booking management:** create, edit, search, filter and cancel bookings.
- **Interactive floor plan:** visual representation of the restaurant tables and their availability at the selected date and time.
- **Automatic table assignment:** picks the available table that best fits the number of guests.
- **Overlap prevention:** conflicts between bookings are controlled with validations, transactions and database constraints.
- **Recurring bookings:** weekly series with an availability check on every date.
- **Table management:** capacities, zones and availability.
- **Opening hours and availability:** services, opening days, booking duration and exceptional closures.
- **Authentication and authorization:** access restricted to authorized staff through Django's authentication system.

### Public portal

- Table availability lookup.
- Selection of date, time and number of guests.
- Online booking without an account.
- Automatic booking confirmation.
- Booking reference generation.
- Responsive design adapted to mobile devices.

## Tech stack

### Frontend

| Technology | Purpose |
|---|---|
| React | User interface development |
| TypeScript | Static typing |
| Vite | Development environment and build |
| SASS/SCSS | Styles and design system |
| React Router | Page navigation |
| TanStack Query | Server state management and HTTP requests |
| FullCalendar | Interactive booking calendar |
| Chart.js | Statistics visualization |
| Lucide React | Icons |
| pnpm | Dependency management |

### Backend

| Technology | Purpose |
|---|---|
| Python | Programming language |
| Django (latest stable version) | Backend framework |
| Django REST Framework | REST API development |
| Django ORM | Data access and management |
| Django Auth | Authentication and authorization |
| PostgreSQL | Relational database |
| Psycopg | PostgreSQL connection |

### Testing

| Technology | Purpose |
|---|---|
| Pytest | Unit and integration tests |
| pytest-django | Django-specific tests |
| Vitest | Frontend tests |
| Playwright | End-to-end tests |
| axe-core | Automated accessibility checks |

### Infrastructure

| Technology | Purpose |
|---|---|
| Vercel | Frontend hosting |
| Render | Backend hosting with Gunicorn |
| Neon | Cloud PostgreSQL database |
| Git | Version control |
| GitHub | Code repository |
| GitHub Actions | Continuous integration |

## Architecture

MesaFlow follows a client-server architecture, with the frontend and the backend separated within a single repository.

The frontend is built with React and TypeScript and communicates with the backend through a REST API built with Django REST Framework.

The backend is a modular monolith: each responsibility of the system lives in its own Django app within the same project.

Business logic, data validation, availability management and database operations are centralized in the backend, which keeps the information consistent regardless of where the requests come from.

```text
React + TypeScript
        │
        │ HTTP / JSON
        ▼
Django REST Framework
        │
        ▼
Django · Business logic
        │
        ▼
Django ORM
        │
        ▼
PostgreSQL
```

## Project structure

```text
mesaflow/
├── backend/       # Backend and REST API
│   ├── config/    # Django configuration
│   ├── apps/      # Business modules
│   └── tests/     # Automated tests
├── frontend/      # React application
├── e2e/           # End-to-end tests with Playwright
├── design/        # Visual reference of the product
├── docs/          # Technical and functional documentation (in Spanish)
├── specs/         # Development specifications (in Spanish)
├── AGENTS.md
├── CLAUDE.md
└── README.md
```

## Data model

The system is organized around the following entities:

- **User:** management panel users.
- **Table:** restaurant tables, with their capacity and zone.
- **Booking:** bookings and customer details.
- **Availability:** opening hours and services.
- **Closure:** exceptional closures of the restaurant.
- **RecurringBooking:** recurring booking series.
- **RestaurantSettings:** operational settings of the restaurant.

## Security and data integrity

MesaFlow includes:

- Authentication with Django sessions.
- CSRF protection.
- Permission-based access control.
- Server-side data validation.
- Protected private endpoints.
- Duplicate booking prevention.
- Concurrency control.
- Atomic transactions for recurring bookings.
- Integrity constraints in PostgreSQL.
- Credentials managed through environment variables.
- Separate development, testing and production environments.

## Local setup

### Requirements

- Python 3.13
- PostgreSQL 15 or later; the project is developed with PostgreSQL 19
- Node.js 26 and pnpm

### 1. Database

Create the local database. With a PostgreSQL role that matches your system user, the connection goes through the socket and needs no password:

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

Edit `backend/.env` and replace `SECRET_KEY` with your own key. You can generate one like this:

```bash
.venv/bin/python -c "import secrets; print(secrets.token_urlsafe(50))"
```

Apply the migrations, load the demo data and start the server:

```bash
.venv/bin/python manage.py migrate
.venv/bin/python manage.py seed_demo --bookings
.venv/bin/python manage.py runserver
```

`seed_demo` creates the 12 tables. With `--bookings` it also adds fictitious bookings for the next 14 days. It can be run several times: it only creates what is missing and does not modify existing data.

### 3. Frontend

In another terminal:

```bash
cd frontend
pnpm install
pnpm dev
```

Vite forwards `/api` requests to the backend (`http://127.0.0.1:8000`), so the browser always works with a single origin.

### 4. Create a panel account

There is no public sign-up and there are no default passwords. Accounts are created with the `create_staff` command, from the `backend` folder:

```bash
.venv/bin/python manage.py create_staff alvaro --email alvaro@example.com --first-name Álvaro --last-name Barrena --admin
```

1. The command asks for `Contraseña:` (password) and then `Repite la contraseña:` (repeat the password). What you type is not shown on screen.
2. The password must pass Django's validators:
   - at least 8 characters;
   - not a common password;
   - not entirely numeric;
   - not similar to the username or the email.
3. If everything goes well, you will see `Cuenta creada: alvaro (restaurant_admin)` (account created).

Options:

- `--admin` assigns the administration role (`restaurant_admin`). Without it, the account gets the floor staff role (`staff_restaurant`).
- If you repeat the command with an existing user, their details, role and password are updated.
- Without an interactive terminal, the password is read from the `MESAFLOW_STAFF_PASSWORD` environment variable.

An account without either role cannot access the panel. The Django admin (`/admin/`) is reserved for superusers.

To switch between the local and Neon databases, manage accounts or understand each `.env` file, see [docs/operations.md](docs/operations.md) (in Spanish).

### 5. Access

Open <http://localhost:5173/login> and log in with the username and password you created. The public booking portal is at <http://localhost:5173/> and needs no account.

### Demo guide

1. **Public portal** (`/`): choose the date, time and number of guests, fill in fictitious details and note the reference.
2. **Bookings** (`/panel/reservas`): search for that reference, open the details and change its status.
3. **Calendar** (`/panel/calendario`): switch between day, week and month, and click a free hour to create a booking.
4. **Weekly series:** in "Nueva reserva" (new booking), enable recurrence. If any date is unavailable, it is flagged and no booking is created.
5. **Floor plan** (`/panel/plano`): change the time to see the occupancy and book from a free table.
6. **Dashboard** (`/panel`): its counters match those of the floor plan at the same moment.
7. **Administration:** in "Horarios" (opening hours), try to close a day that has bookings. The change is blocked and the affected references are shown. Requires an account created with `--admin`.

### Tests

```bash
# Backend (creates and destroys its own test database)
cd backend && .venv/bin/pytest

# Frontend
cd frontend && pnpm lint && pnpm test && pnpm build

# E2E with Playwright (uses the local mesaflow_e2e database, Django on 8010 and the app on 4174)
cd frontend && pnpm exec playwright install chromium && pnpm test:e2e
```

Tests never run against the production database.

## Development methodology

The project follows **Spec-Driven Development (SDD)**, a methodology in which the functional and technical specifications are the source of truth throughout the development cycle.

Each feature has three documents:

- `spec.md`: functional requirements and acceptance criteria.
- `plan.md`: technical design and implementation strategy.
- `tasks.md`: development and validation tasks.

This approach supports requirement traceability, architectural consistency, code maintenance and the verification of the expected behavior through automated tests.

## Design and user experience

MesaFlow has a visual identity inspired by the restaurant industry, combining a warm, minimalist look with a professional management interface.

The private panel prioritizes operational efficiency, while the public portal offers a simple, elegant and accessible booking experience.

The application uses a consistent design system, reusable components and an interface that adapts to desktops, tablets and mobile devices.

## Academic context

MesaFlow is one of the practical projects of the Django module in the Conquer Blocks Full Stack Development Master's program.

The project applies frontend and backend development, software architecture, REST APIs, relational databases, authentication, security, business logic and automated testing in a scenario that simulates the real needs of a restaurant.

## Project status

Feature-complete, validated locally and in continuous integration, and published as a demo: <https://mesaflow-casaoliva.vercel.app>

Use fictitious data only. The backend runs on a free plan that sleeps after 15 minutes without traffic, so the first visit can take about a minute. The deployment steps are in [docs/deployment.md](docs/deployment.md), section 6 (in Spanish).

## Author

**Álvaro Barrena Revilla**

- Portfolio: [alvarobarrena.com](https://www.alvarobarrena.com/)
- GitHub: [github.com/alvarobarrenadev](https://github.com/alvarobarrenadev)
