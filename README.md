# Sistema de registro, asientos y vehiculos para auditorio

Plataforma web para un evento en auditorio. Permite registrar asistentes generales y especiales con
asignacion automatica de asiento, registrar vehiculos, consultar un mapa interactivo cuya
privacidad se garantiza desde el servidor, y administrar todo con tres perfiles. Genera
comprobantes PDF, pulseras imprimibles y estadisticas. Funciona como PWA y se adapta a movil.

Las reglas de negocio y los roles estan en [docs/ROLES.md](docs/ROLES.md). El diseno completo esta en
`docs/superpowers/specs/2026-11-08-auditorio-design.md`.

## Pila tecnologica

- Backend: Python, Django 6, Django REST Framework, drf-spectacular, ReportLab (PDF), qrcode, Pillow.
- Frontend: Angular 21 (PWA con service worker), Chart.js.
- Base de datos: SQLite en desarrollo, PostgreSQL en produccion (via `DATABASE_URL`).
- Correo: consola en desarrollo, SMTP en produccion.

## Requisitos

- Python 3.12 o superior (probado con 3.14; en Windows: `py -3.14`).
- Node.js 20 o superior y npm.

## Instalacion local (SQLite)

### Backend

Desde la raiz del repositorio (ejemplo en Windows con Git Bash o PowerShell):

```
cd backend
py -3.14 -m venv .venv
.venv/Scripts/python -m pip install -r requirements-dev.txt
copy .env.example .env
.venv/Scripts/python manage.py migrate
.venv/Scripts/python manage.py crear_admin --usuario admin --rol general
.venv/Scripts/python manage.py demo_cargar
.venv/Scripts/python manage.py runserver 127.0.0.1:8000
```

En Linux o macOS use `python3 -m venv .venv`, `.venv/bin/python` y `cp .env.example .env`.

Notas:

- `crear_admin` pide la contrasena por consola (tambien acepta la variable de entorno
  `AUDITORIO_ADMIN_PASSWORD`). El valor de `--rol` es `general`, `vehiculos` o `asientos`.
- `demo_cargar` es opcional. Llena los 1,125 asientos (135 especiales y 990 generales), crea 150
  vehiculos con foto de ejemplo y tres cuentas de administrador de prueba: `demo_general`,
  `demo_vehiculos` y `demo_asientos`. Opciones: `--vehiculos N`, `--semilla N`, `--reiniciar`
  (borra antes los datos demo; con `DEBUG=False` exige `--forzar`) y `--credenciales RUTA`.
- Las contrasenas demo se imprimen una sola vez en la consola y se guardan en
  `backend/.demo-credenciales.txt` (ignorado por git).
- `demo_borrar` elimina solo los datos demo (`es_demo`), sus fotos y las cuentas `demo_*`; no toca los
  registros reales. Con `DEBUG=False` exige `--forzar`.
- Sin `EMAIL_HOST`, los correos (por ejemplo el del usuario especial) se imprimen en la consola del
  servidor.

### Frontend

```
cd frontend
npm install
npm start
```

La aplicacion queda en http://localhost:4200. `npm start` usa `proxy.conf.json`, que redirige `/api`
a http://127.0.0.1:8000, de modo que navegador y API comparten origen (necesario para la sesion y
CSRF). El backend debe estar corriendo.

### Pruebas

```
cd backend && .venv/Scripts/python -m pytest -q
cd frontend && npx ng test --watch=false
```

### Documentacion de la API

Con el backend en marcha: http://127.0.0.1:8000/api/docs/ (Swagger). El esquema OpenAPI esta en
`/api/esquema/`.

## Produccion

El despliegue se documenta aqui pero no se automatiza.

1. Base de datos PostgreSQL: defina `DATABASE_URL=postgres://usuario:clave@host:5432/auditorio` e
   instale el controlador de PostgreSQL correspondiente en el entorno.
2. Variables de entorno (todas listadas en `backend/.env.example`):
   - `DJANGO_DEBUG=False`.
   - `DJANGO_SECRET_KEY`: obligatoria, larga y aleatoria. Si falta se usa una clave insegura de
     desarrollo.
   - `ALLOWED_HOSTS`: el dominio real, separado por comas si son varios.
   - SMTP: `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `EMAIL_USE_TLS`,
     `EMAIL_FROM`.
   - `EVENTO_NOMBRE`, `EVENTO_FECHA`, `EVENTO_LUGAR` y `URL_PUBLICA_FRONTEND` (dominio publico, con
     https).
   - `NUM_PROXIES`: numero de proxies inversos de confianza delante de Django. Es importante para los
     limites de peticiones por IP: con 0 se ignora `X-Forwarded-For` y, detras de un proxy, todos los
     clientes compartirian la misma IP; con un valor mayor al real, un cliente podria falsear su IP.
   - `THROTTLE_REGISTRO`, `THROTTLE_LOGIN`, `THROTTLE_MI_ASIENTO` para ajustar los limites.
3. `python manage.py migrate` y `python manage.py collectstatic --noinput` (escribe en
   `backend/staticfiles`).
4. Ejecute Django con un servidor WSGI (por ejemplo gunicorn o waitress) detras de un proxy inverso.
5. Compile Angular con `npm run build` (salida en `frontend/dist`) y sirvalo desde el mismo origen
   que la API: el proxy inverso entrega los archivos estaticos de Angular y reenvia `/api/` a Django.
   La sesion usa cookie y CSRF, por lo que no se debe separar en dominios distintos.
6. `MEDIA_ROOT` (`backend/media`) NO debe servirse publicamente. Las fotos de vehiculos solo se
   entregan por la API protegida (`/api/admin/vehiculos/<id>/foto/`, con sesion y permiso). El proxy
   no debe exponer esa carpeta.
7. Use HTTPS en todo el sitio. Los enlaces privados de "Mi asiento" contienen un token secreto y
   viajan en la URL.
8. No ejecute `demo_cargar` en produccion.

## Estructura del repositorio

```
backend/             Django: config/ (settings, urls) y apps/
  apps/catalogos     paises, estados, municipios
  apps/auditorio     asientos (1,125 fijos) y plano
  apps/registros     asistentes generales y especiales, asignacion, token, correo
  apps/vehiculos     registro de vehiculos y fotos protegidas
  apps/cuentas       roles, login/logout, permisos, crear_admin
  apps/documentos    comprobante PDF y pulseras
  apps/estadisticas  agregados
  apps/auditoria     bitacora de acciones administrativas
  apps/demo          demo_cargar y demo_borrar
frontend/            Angular (PWA)
docs/                ROLES.md y especificacion de diseno
.claude/launch.json  configuraciones de arranque (backend y frontend)
```
