# Sistema de registro, asientos y vehículos para auditorio

Plataforma web para un evento en auditorio. Permite registrar asistentes generales y especiales con
asignación automática de asiento, registrar vehículos, consultar un mapa interactivo cuya
privacidad se garantiza desde el servidor, y administrar todo con tres perfiles. Genera
comprobantes PDF, pulseras imprimibles y estadísticas. Funciona como PWA y se adapta a móvil.

Las reglas de negocio y los roles están en [docs/ROLES.md](docs/ROLES.md). El diseño completo está en
`docs/superpowers/specs/2026-11-08-auditorio-design.md`.

## Pila tecnológica

- Backend: Python, Django 6, Django REST Framework, drf-spectacular, ReportLab (PDF), qrcode, Pillow.
- Frontend: Angular 21 (PWA con service worker), Chart.js.
- Base de datos: SQLite en desarrollo, PostgreSQL en producción (vía `DATABASE_URL`).
- Correo: consola en desarrollo, SMTP en producción.

## Inicio rápido (paquete listo)

El archivo `paquete/Auditorio-Moises-registro.zip` trae todo listo para probar el sistema sin instalar Node.js:
el frontend ya compilado (PWA), el backend, una base de datos con datos de demostración y
`CREDENCIALES.txt` con las cuentas de administrador.

1. Instale Python 3.12 o superior (en Windows marque "Add python.exe to PATH").
2. Descomprima el ZIP y ejecute `INICIAR.bat` (Windows) o `sh iniciar.sh` (Linux o macOS).
   La primera vez instala las dependencias (requiere Internet).
3. Abra http://localhost:8000. El panel de administración está en http://localhost:8000/admin/login.
   Si el puerto 8000 está ocupado use otro: en la consola de Windows `set PUERTO=8080` y luego `INICIAR.bat`, o
   `PUERTO=8080 sh iniciar.sh`; en ese caso cambie también `URL_PUBLICA_FRONTEND` en `backend/.env`.

Desde un celular en la misma red Wi-Fi use `http://IP-DE-LA-PC:8000` (en Windows la IP aparece con
`ipconfig`). Para **instalar la PWA** (botón "Instalar" o "Agregar a pantalla de inicio") el navegador
exige HTTPS, salvo en `localhost`; en producción el sitio debe publicarse con HTTPS.

El paquete corre en modo demostración (`backend/.env.local.example`): no lo exponga a Internet así.
Para producción siga la sección [Producción](#producción).

Con el frontend compilado en `frontend/dist/frontend/browser` (`npm run build`), Django lo sirve en
el mismo origen que la API (WhiteNoise): las rutas de Angular devuelven `index.html` y los archivos
con hash se guardan en caché un año. Defina `FRONTEND_DIST=` (vacío) si un proxy inverso sirve el
frontend por separado.

## Requisitos

- Python 3.12 o superior (probado con 3.14; en Windows: `py -3.14`).
- Node.js 20.19 o superior y npm.

## Instalación local (SQLite)

### Backend

Desde la raíz del repositorio (ejemplo en Windows con Git Bash o PowerShell):

```
cd backend
py -3.14 -m venv .venv
.venv/Scripts/python -m pip install -r requirements-dev.txt
cp .env.example .env
.venv/Scripts/python manage.py migrate
.venv/Scripts/python manage.py crear_admin --usuario admin --rol general
.venv/Scripts/python manage.py demo_cargar
.venv/Scripts/python manage.py runserver 127.0.0.1:8000
```

En Git Bash use `cp .env.example .env`; en PowerShell, `copy .env.example .env`. En Linux o macOS use
`python3 -m venv .venv`, `.venv/bin/python` y `cp .env.example .env`.

Notas:

- `crear_admin` pide la contraseña por consola (también acepta la variable de entorno
  `AUDITORIO_ADMIN_PASSWORD`). El valor de `--rol` es `general`, `vehiculos` o `asientos`.
- `demo_cargar` es opcional. Llena los 1,125 asientos (135 especiales y 990 generales), crea 150
  vehículos con foto de ejemplo y tres cuentas de administrador de prueba: `demo_general`,
  `demo_vehiculos` y `demo_asientos`. Opciones: `--vehiculos N`, `--semilla N`, `--reiniciar`
  (borra antes los datos demo; con `DEBUG=False` exige `--forzar`) y `--credenciales RUTA`.
- Las contraseñas demo se imprimen una sola vez en la consola y se guardan en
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

La aplicación queda en http://localhost:4200. `npm start` usa `proxy.conf.json`, que redirige `/api`
a http://127.0.0.1:8000, de modo que navegador y API comparten origen (necesario para la sesión y
CSRF). El backend debe estar corriendo.

### Pruebas

```
cd backend && .venv/Scripts/python -m pytest -q
cd frontend && npx ng test --watch=false
```

### Documentación de la API

Con el backend en marcha: http://127.0.0.1:8000/api/docs/ (Swagger). El esquema OpenAPI está en
`/api/esquema/`.

Advertencia: `/api/docs/` y `/api/esquema/` son públicos (no requieren sesión). En producción se
recomienda restringirlos en el proxy inverso (por IP o autenticación básica) o bloquearlos.

## Producción

El despliegue se documenta aquí pero no se automatiza.

1. Base de datos PostgreSQL: defina `DATABASE_URL=postgres://usuario:clave@host:5432/auditorio` e
   instale el controlador de PostgreSQL correspondiente en el entorno.
2. Variables de entorno (todas listadas en `backend/.env.example`). No copie ese archivo tal cual a
   producción: contiene valores de desarrollo.
   - `DJANGO_DEBUG=False`.
   - `DJANGO_SECRET_KEY`: obligatoria, larga y aleatoria. Con `DJANGO_DEBUG=False`, si falta o es el
     valor de ejemplo, el sistema no arranca (`ImproperlyConfigured`).
   - `ALLOWED_HOSTS`: el dominio real, separado por comas si son varios.
   - HTTPS (solo con `DJANGO_DEBUG=False`): las cookies de sesión y CSRF se marcan como `Secure`.
     `USAR_PROXY_HTTPS=true` (por defecto false) hace que Django confíe en `X-Forwarded-Proto` del
     proxy inverso; actívelo solo si el proxy lo establece siempre y los clientes no pueden
     falsearlo. `CSRF_TRUSTED_ORIGINS` (separados por comas, por defecto vacío) lista los orígenes
     HTTPS confiables, por ejemplo `https://auditorio.example.com`.
   - SMTP: `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `EMAIL_USE_TLS`,
     `EMAIL_FROM`. Con `DJANGO_DEBUG=False`, `EMAIL_HOST` es obligatorio (el sistema no arranca si
     está vacío) salvo que se defina `EMAIL_PERMITIR_CONSOLA=true`.
   - `EVENTO_NOMBRE`, `EVENTO_FECHA`, `EVENTO_LUGAR` y `URL_PUBLICA_FRONTEND` (dominio público; con
     `DJANGO_DEBUG=False` debe comenzar con `https://` o el sistema no arranca).
   - `NUM_PROXIES`: número de proxies inversos de confianza delante de Django. Es importante para los
     límites de peticiones por IP: con 0 se ignora `X-Forwarded-For` y, detrás de un proxy, todos los
     clientes compartirían la misma IP; con un valor mayor al real, un cliente podría falsear su IP.
   - `THROTTLE_REGISTRO`, `THROTTLE_LOGIN`, `THROTTLE_MI_ASIENTO` para ajustar los límites.
3. `python manage.py migrate` y `python manage.py collectstatic --noinput` (escribe en
   `backend/staticfiles`).
4. Ejecute Django con un servidor WSGI (por ejemplo gunicorn o waitress) detrás de un proxy inverso.
5. Compile Angular con `npm run build` (salida en `frontend/dist`) y sírvalo desde el mismo origen
   que la API: el proxy inverso entrega los archivos estáticos de Angular y reenvía `/api/` a Django.
   La sesión usa cookie y CSRF, por lo que no se debe separar en dominios distintos.
   El proxy debe exponer únicamente `/api/` hacia Django. No exponga el resto de rutas de Django.
6. `MEDIA_ROOT` (`backend/media`) NO debe servirse públicamente. Las fotos de vehículos solo se
   entregan por la API protegida (`/api/admin/vehiculos/<id>/foto/`, con sesión y permiso). El proxy
   no debe exponer esa carpeta.
7. Use HTTPS en todo el sitio. Los enlaces privados de "Mi asiento" contienen un token secreto y
   viajan en la URL.
8. No ejecute `demo_cargar` en producción: con `DJANGO_DEBUG=False` se niega a correr salvo `--forzar`.

## Estructura del repositorio

```
backend/             Django: config/ (settings, urls) y apps/
  apps/catalogos     países y estados
  apps/auditorio     asientos (1,125 fijos) y plano
  apps/registros     asistentes generales y especiales, asignación, token, correo
  apps/vehiculos     registro de vehículos y fotos protegidas
  apps/cuentas       roles, login/logout, permisos, crear_admin
  apps/documentos    comprobante PDF y pulseras
  apps/estadisticas  agregados
  apps/auditoria     bitácora de acciones administrativas
  apps/demo          demo_cargar y demo_borrar
frontend/            Angular (PWA)
docs/                ROLES.md y especificación de diseño
.claude/launch.json  configuraciones de arranque (backend y frontend)
```
