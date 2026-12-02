# Guía de operación: local y Neon

Cómo cambiar de base de datos, gestionar cuentas y entender los archivos `.env`. Todos los comandos se ejecutan desde `backend`, uno a uno:

```bash
cd /home/alvaro/ConquerBlocks/django/proyectos-django/mesaflow/backend
```

## 1. Bases de datos

| Base | Dónde está | Para qué sirve |
|---|---|---|
| `mesaflow` | PostgreSQL local | Desarrollo diario |
| `mesaflow_e2e` | PostgreSQL local | Pruebas E2E; se crea sola |
| `test_mesaflow` | PostgreSQL local | `pytest`; se crea y se borra sola |
| `mesaflow_demo` | Neon | Demo publicada |
| `mesaflow` | Neon (proyecto `mesaflow-spike`) | Prueba inicial de la spec 001; no se usa |

Local y Neon son independientes: las cuentas, contraseñas y reservas de una base no existen en la otra.

## 2. Archivos `.env`

Están en `backend/`. Contienen claves o contraseñas, por eso Git los ignora, salvo `.env.example`. Al clonar el repositorio en otro equipo hay que crearlos de nuevo.

| Archivo | Contenido | Quién lo usa |
|---|---|---|
| `.env.example` | Plantilla sin valores reales; sí está en Git | Se copia para crear `.env` |
| `.env` | Configuración local: `SECRET_KEY`, `DJANGO_DEBUG`, `DATABASE_URL` | Django lo lee solo en local y en `pytest` |
| `.env.spike` | URLs de Neon de la prueba inicial | Nadie automáticamente; sirvió para crear `.env.demo` |
| `.env.demo` | URLs de Neon de `mesaflow_demo` | Nadie automáticamente; se lee a mano con los comandos de abajo |

Render no lee ninguno: sus variables están en `render.yaml` y, las secretas, en su panel (`deployment.md`, apartado 6). Vercel no necesita variables.

`.env.spike` y `.env.demo` guardan dos URLs de la misma base:

- `DATABASE_URL` (pooled, el host incluye `-pooler`): reparte conexiones; es la que usa la app en Render.
- `DATABASE_DIRECT_URL` (directa): para migraciones y comandos desde tu equipo.

Si falta `.env.demo`, se crea a partir de `.env.spike`:

```bash
sed 's#/mesaflow?#/mesaflow_demo?#' .env.spike > .env.demo && chmod 600 .env.demo
```

Si faltan los dos, copia las URLs desde "Connect" en el panel de Neon, con y sin "Connection pooling", y elige la base `mesaflow_demo`.

## 3. Cambiar entre local y Neon

Django usa la `DATABASE_URL` de la terminal y, si no hay ninguna, la de `.env`. El cambio solo afecta a esa terminal.

**Apuntar a Neon:**

```bash
export DATABASE_URL="$(grep '^DATABASE_DIRECT_URL=' .env.demo | cut -d= -f2-)"
```

**Volver a local** (o cerrar la terminal):

```bash
unset DATABASE_URL
```

**Comprobar dónde estás** antes de cambiar nada. Un host vacío significa local:

```bash
.venv/bin/python manage.py shell -c "from django.db import connection as c; print('host:', c.settings_dict['HOST'], '| base:', c.settings_dict['NAME'])"
```

Vuelve siempre a local al terminar. Si arrancas `runserver` apuntando a Neon, las reservas que hagas irán a la demo. Las pruebas de `pytest` rechazan cualquier base remota.

## 4. Cuentas

Los comandos son iguales en local y en Neon; actúan sobre la base a la que apunta la terminal.

**Ver las cuentas:**

```bash
.venv/bin/python manage.py shell -c "from django.contrib.auth.models import User; [print(u.username, list(u.groups.values_list('name', flat=True)), 'activa' if u.is_active else 'inactiva') for u in User.objects.all()]"
```

**Crear una cuenta** (sin `--admin`, es de personal de sala):

```bash
.venv/bin/python manage.py create_staff USUARIO --email EMAIL --first-name NOMBRE --last-name APELLIDOS --admin
```

Si el usuario ya existe, el comando actualiza sus datos, su rol y su contraseña, y lo reactiva.

**Cambiar la contraseña** (cierra las sesiones abiertas de esa cuenta):

```bash
.venv/bin/python manage.py changepassword USUARIO
```

**Cambiar el nombre de usuario** (conserva la contraseña; debe imprimir `1`):

```bash
.venv/bin/python manage.py shell -c "from django.contrib.auth.models import User; print(User.objects.filter(username='ACTUAL').update(username='NUEVO'))"
```

**Desactivar una cuenta** (no podrá entrar; debe imprimir `1`):

```bash
.venv/bin/python manage.py shell -c "from django.contrib.auth.models import User; print(User.objects.filter(username='USUARIO').update(is_active=False))"
```

## 5. Datos y migraciones

| Comando | Qué hace | Cuándo |
|---|---|---|
| `.venv/bin/python manage.py migrate` | Crea o actualiza las tablas, los horarios y la configuración inicial | En una base nueva y tras cambios en los modelos, en local y en Neon |
| `.venv/bin/python manage.py seed_demo` | Crea las 12 mesas que falten | En una base nueva |
| `.venv/bin/python manage.py seed_demo --bookings` | Además, añade reservas ficticias para 14 días | En la demo, y otra vez antes de una evaluación |

`seed_demo` no modifica ni duplica lo que ya existe.

## 6. Problemas frecuentes

| Mensaje | Causa y solución |
|---|---|
| `.env.demo: No such file or directory` | No estás en `backend` o el archivo no se ha creado (apartado 2) |
| `export: not valid in this context` | Se han pegado dos comandos en la misma línea; ejecútalos uno a uno |
| `Missing required environment variable: DATABASE_URL` | Variable vacía, por ejemplo tras un `export` fallido; ejecuta `unset DATABASE_URL` |
| `database "mesaflow_demo" does not exist` | Falta crear la base en Neon (`deployment.md`, apartado 6, paso 2) |
| Usuario o contraseña incorrectos | Quizá la cuenta está en la otra base; comprueba dónde estás y lista las cuentas |
