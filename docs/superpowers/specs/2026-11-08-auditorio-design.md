# Sistema de registro, asignación de asientos y control de vehículos — Diseño

Fecha: 2026-11-08
Estado: en revisión

## 1. Objetivo

Plataforma web para un evento en auditorio: registro de asistentes generales y especiales con
asignación automática de asiento, registro de vehículos, mapa interactivo con privacidad garantizada
desde el servidor, tres perfiles administrativos, comprobantes PDF, pulseras imprimibles y
estadísticas. Debe funcionar como PWA y verse bien en móvil.

Requisitos de presentación: interfaz clara (fondo blanco, grises suaves, un color de acento
institucional), sin tema oscuro y sin emojis en ninguna parte del sistema.

## 2. Decisiones tomadas

| Tema | Decisión |
|---|---|
| Ubicación | Repositorio propio en `C:\Users\usuario\Documents\Auditorio`, independiente de Rufus/CAP |
| Backend | Python 3.14, Django 6, Django REST Framework |
| Frontend | Angular (versión estable instalada con el CLI), PWA con `@angular/pwa` |
| Base de datos | SQLite en desarrollo local; PostgreSQL en producción vía `DATABASE_URL` |
| Correo | Backend de consola en desarrollo; SMTP configurable en `.env` |
| PDF | ReportLab (sin dependencias nativas en Windows); QR con `qrcode` |
| Acceso del asistente | Enlace privado con token aleatorio (enfoque A) |
| Sesión de administradores | Sesión de Django (cookie HttpOnly) + CSRF; Angular usa proxy en desarrollo para mismo origen |

## 3. Estructura del repositorio

```
Auditorio/
  backend/
    config/                 settings, urls, wsgi
    apps/
      catalogos/            Pais, Estado, Municipio
      auditorio/            Asiento (1,125 fijos)
      registros/            AsistenteGeneral, UsuarioEspecial, asignación, token
      vehiculos/            Vehiculo
      cuentas/              roles, login/logout, permisos
      documentos/           comprobante PDF, pulseras PDF
      estadisticas/         agregados
      auditoria/            bitácora de acciones administrativas
      demo/                 comandos demo_cargar / demo_borrar
    requirements.txt, requirements-dev.txt, .env.example, pytest.ini
  frontend/                 proyecto Angular
  docs/
  README.md
```

## 4. Modelo del auditorio

- 5 bloques a lo ancho (A–E), 25 filas de bloques, 9 sillas por bloque: 1,125 asientos.
- Numeración continua P1–P1125: de la fila 1 (junto al escenario) hacia atrás; dentro de cada
  fila, de izquierda a derecha recorriendo los bloques A a E. Fila 1 = P1–P45, fila 2 = P46–P90...
- Filas 1–3 (P1–P135): tipo `ESPECIAL`. Filas 4–25 (P136–P1125): tipo `GENERAL`.
- El escenario conserva el diseño aprobado en `auditorio.html`: bloque café a la izquierda,
  PÚLPITO al centro y E1 a la derecha.
- `Asiento`: `numero` (único, 1–1125), `etiqueta` ("P136"), `fila`, `bloque`, `posicion` (1–9),
  `tipo`. Se crea con una migración de datos; nunca se edita desde la API.

## 5. Datos y catálogos

- `Pais`: nombre, código ISO-2. Catálogo completo de países.
- `Estado`: 32 entidades federativas, ligado a México.
- `Municipio`: catálogo INEGI (2,469 municipios aprox.), ligado a `Estado`. Se carga desde un
  archivo de datos versionado en el repositorio mediante migración de datos. Si al implementar no es
  posible obtener el catálogo oficial completo, se documenta la fuente usada y se avisa antes de
  continuar.

### AsistenteGeneral
`nombres`, `apellido_paterno`, `apellido_materno`, `pais`, `estado` (nulo), `municipio` (nulo),
`clave_unica` (normalizada), `asiento` (OneToOne, único), `folio`, `token_hash`, `es_demo`,
`creado`.

Reglas de procedencia:
- País = México: `estado` y `municipio` obligatorios, y el municipio debe pertenecer al estado.
- Otro país: `estado` y `municipio` deben venir vacíos; si llegan, se rechazan.

Duplicado: `clave_unica` = nombre completo + país + estado + municipio, en minúsculas, sin acentos
y con espacios colapsados. Restricción `UNIQUE` en la base de datos.

### UsuarioEspecial
`nombre_completo`, `correo` (único, normalizado en minúsculas), `pais`, `estado` (nulo),
`asiento` (OneToOne, único), `folio`, `token_hash`, `es_demo`, `creado`.

Reglas de procedencia:
- País = México: `estado` obligatorio.
- Otro país: sin estado.

Duplicado: correo repetido. Restricción `UNIQUE` en la base de datos.

### Vehiculo
`propietario`, `marca`, `modelo`, `anio`, `placas` (única, normalizada: mayúsculas, sin espacios
ni guiones), `foto`, `telefono`, `es_demo`, `creado`.

Validaciones:
- Año entre 1950 y el año actual + 1.
- Teléfono de 10 dígitos para México, o formato internacional E.164 (`+` y de 8 a 15 dígitos).
- Foto JPEG, PNG o WebP de 5 MB como máximo. El tipo se verifica abriendo la imagen con Pillow,
  no por la extensión. Se guarda con un nombre aleatorio.
- Todos los campos son obligatorios.

### Folio y token
- `folio`: referencia legible y no secuencial, por ejemplo `G-7K3QF2` (G = general, E = especial).
- `token`: 32 bytes aleatorios (`secrets.token_urlsafe`). Se muestra una sola vez: en la respuesta
  del registro, en el PDF (como QR y URL) y, para especiales, en el correo. En la base de datos solo
  se guarda el `sha256` del token. Si se pierde el enlace, un administrador puede emitir uno nuevo,
  lo que invalida el anterior y queda en la bitácora.

## 6. Asignación automática de asientos

1. Validar los datos y el duplicado.
2. Dentro de `transaction.atomic()`, buscar el primer asiento libre del rango del tipo (orden
   ascendente por `numero`): GENERAL desde P136, ESPECIAL desde P1.
3. Crear el registro con ese asiento. La restricción `UNIQUE` sobre `asiento` impide que dos
   registros obtengan el mismo lugar.
4. Si ocurre un `IntegrityError` por el asiento (registro simultáneo), reintentar con el siguiente
   libre, hasta 5 intentos. Si el error es por duplicado de persona, se responde 409 con un mensaje
   claro.
5. Si no hay asientos libres en el rango, se responde 409 "Cupo lleno".

En PostgreSQL además se usa `select_for_update(skip_locked=True)` al buscar el asiento. En SQLite
basta con la escritura serializada y la restricción única. El usuario no puede elegir ni cambiar su
asiento: la API no acepta ese campo.

## 7. API REST

Prefijo `/api/`. Respuestas en JSON; los errores de validación vienen por campo.

### Públicos (sin sesión)
| Método | Ruta | Respuesta |
|---|---|---|
| GET | `catalogos/paises/` | lista de países |
| GET | `catalogos/estados/` | estados de México |
| GET | `catalogos/estados/<id>/municipios/` | municipios del estado |
| GET | `auditorio/plano/` | geometría: filas, bloques, etiquetas y tipo de cada asiento. **Sin ocupación** |
| POST | `registros/general/` | crea el registro; devuelve nombre, asiento, folio, token y URL privada |
| POST | `registros/especial/` | ídem; además envía el correo |
| POST | `vehiculos/` | registro de vehículo (multipart) |
| GET | `mi-asiento/<token>/` | solo el asiento, nombre, folio y tipo de ese token |
| GET | `mi-asiento/<token>/comprobante.pdf` | PDF propio |

Reglas para `mi-asiento`:
- Un token inválido responde 404 sin dar detalles.
- La respuesta no incluye IDs internos.
- El endpoint tiene límite de peticiones por IP (throttle de DRF).
- Los endpoints de registro también tienen límite de peticiones por IP.

### Administración (sesión + permiso)
| Ruta | Permiso |
|---|---|
| `auth/login/`, `auth/logout/`, `auth/yo/` (devuelve rol y permisos) | — |
| `admin/asientos/` (ocupación completa: número, nombre, tipo, folio) | `ver_asientos` |
| `admin/registros/generales/`, `admin/registros/especiales/` (búsqueda y paginación) | `ver_asistentes` |
| `admin/registros/<tipo>/<id>/reemitir-enlace/` | `gestionar_asistentes` |
| `admin/vehiculos/` (búsqueda por propietario o placas), foto protegida | `ver_vehiculos` |
| `admin/estadisticas/` | `ver_estadisticas` |
| `admin/pulseras.pdf?tipo=general\|especial&ids=...` | `generar_pulseras` |
| `admin/auditoria/` | `ver_auditoria` |

Las fotos de vehículos no se sirven como archivos estáticos públicos. Solo se entregan a través de
un endpoint protegido por permiso.

## 8. Roles y permisos

Los roles son grupos de Django con permisos personalizados. Se crean con una migración de datos.

| Permiso | Admin General | Admin Vehículos | Admin Asientos y Estadísticas |
|---|---|---|---|
| ver_asientos | sí | no | sí |
| ver_asistentes | sí | no | sí |
| gestionar_asistentes | sí | no | no |
| ver_vehiculos | sí | sí | no |
| ver_estadisticas | sí | no | sí (asistentes) |
| generar_pulseras | sí | no | no |
| ver_auditoria | sí | no | no |

- El backend valida el permiso en cada endpoint con una clase de permiso de DRF.
- Angular oculta el menú y protege las rutas con guards según la respuesta de `auth/yo/`. Esto es
  solo comodidad visual: la seguridad real la pone el backend.
- El total de vehículos en estadísticas solo se incluye si el usuario tiene `ver_vehiculos`.

## 9. Auditoría

Se registran: inicio y cierre de sesión de administradores, consultas a listados de datos
personales, reemisión de enlaces, generación de pulseras, y carga o borrado de datos demo. Cada
registro guarda usuario, acción, objeto, IP y fecha. Los registros públicos de asistentes guardan
su fecha de creación y el asiento asignado.

## 10. Documentos

- **Comprobante PDF** (tamaño carta):
  - nombre del evento, nombre completo, número de asiento grande, bloque y fila, folio y tipo;
  - QR con la URL privada;
  - una miniatura del plano que resalta solo su asiento.
- **Pulseras:** tira de 25.4 cm × 2.5 cm, con el nombre del evento, nombre completo, asiento y
  folio. Se acomodan varias tiras por hoja carta para recortar. Se pueden generar individuales, por
  lote o filtradas por tipo. Los datos salen de la base de datos.
- **Correo de usuario especial:** texto plano + HTML con nombre, asiento, folio, datos del evento y
  la URL privada. Si el envío falla, el registro no se revierte; el fallo queda en la bitácora.

## 11. Frontend (Angular)

### Rutas públicas
- `/registro`: asistentes generales. País con buscador; estado y municipio aparecen solo si el país
  es México.
- `/registro-especial`: usuarios especiales. Estado solo si el país es México.
- `/vehiculos/registro`: formulario de vehículo con vista previa de la foto.
- `/mi-asiento/:token`: mapa con todos los asientos en gris neutro y el propio resaltado; al hacer
  clic en él se muestra su número y su nombre. Los demás asientos no son interactivos. Incluye el
  botón de descarga del PDF.

### Al terminar un registro
Se abre un modal con el nombre, el asiento, el folio, "Descargar comprobante (PDF)", "Ver mi lugar
en el mapa" y el enlace privado para guardar. Solo aparece después de recibir la respuesta exitosa
del servidor.

### Panel `/admin` (login)
- Mapa completo (ocupados/libres, con detalle al hacer clic).
- Registros con búsqueda.
- Vehículos: tarjetas o tabla con foto, búsqueda, botón de WhatsApp (`https://wa.me/<numero>`) y
  botón de llamada (`tel:`).
- Estadísticas: tarjetas KPI; barras por país, estado y municipio; gráfica circular de procedencia;
  y rankings.
- Pulseras.
- Bitácora.

El menú se muestra según el rol.

### Diseño y PWA
- Componentes reutilizables: mapa del auditorio (modos `privado` y `admin`), selector de
  procedencia, modal de confirmación y tarjeta KPI.
- Gráficas con una librería ligera (Chart.js).
- Responsive: el mapa en móvil tiene zoom y desplazamiento; los formularios van en una columna.
- PWA: manifest, íconos, service worker que cachea solo el shell de la aplicación. La API nunca se
  sirve desde caché. Si no hay conexión, el formulario lo indica y no confirma el registro.

## 12. Datos de demostración

`manage.py demo_cargar`:
- 135 usuarios especiales y 990 generales, con lo que se llenan los 1,125 asientos.
- Nombres ficticios y correos `@ejemplo.test`.
- Mezcla de países, y de estados y municipios mexicanos.
- 150 vehículos con marcas y modelos variados, placas únicas, teléfonos ficticios y una imagen
  generada de placeholder.
- Tres cuentas de administrador de prueba (una por rol). Las contraseñas se generan, se guardan en
  `backend/.demo-credenciales.txt` (ignorado por git) y se imprimen una vez en la consola.

`manage.py demo_borrar` elimina solo los registros con `es_demo=True` y las cuentas de prueba. Se
niega a correr si `DEBUG=False`, salvo que se pase `--forzar`.

## 13. Pruebas

pytest + pytest-django. Escenarios mínimos:
- El primer registro general recibe P136; el siguiente, P137; nunca reciben P1–P135.
- El registro especial recibe P1–P135 y se envía el correo.
- Un mexicano debe dar estado y municipio coherentes; un extranjero sin estado ni municipio pasa, y
  con estado se rechaza.
- Duplicados: general (misma persona y procedencia), especial (mismo correo) y vehículo (mismas
  placas, también con otro formato) reciben 409.
- Un asiento nunca se repite (prueba de registros en paralelo con hilos, en PostgreSQL si está
  disponible; en SQLite, la prueba de reintento).
- Privacidad:
  - `plano/` no contiene nombres ni ocupación;
  - `mi-asiento/<token>` solo devuelve lo propio;
  - un token alterado responde 404;
  - `admin/*` sin sesión responde 403;
  - el Admin de Vehículos en `admin/asientos/` responde 403;
  - el Admin de Asientos en `admin/vehiculos/` responde 403.
- Los PDF (comprobante y pulseras) se generan sin error y contienen el asiento.
- Validaciones de vehículo: año, teléfono y foto (tipo y tamaño).
- Las estadísticas coinciden con los conteos de la base de datos.
- `demo_cargar` llena los 1,125 asientos; `demo_borrar` no toca los registros reales.

Al final se revisan en el navegador: los tres formularios, el modal, la descarga del PDF, el mapa
privado, cada rol del panel y la vista móvil.

## 14. Entregables

- Código de Angular y de Django, con modelos, migraciones y migraciones de datos.
- API documentada con drf-spectacular (`/api/docs/`).
- `.env.example`.
- README con la instalación (local con SQLite y producción con PostgreSQL).
- `docs/ROLES.md` con roles, permisos y reglas de negocio.
- Comandos para datos demo y credenciales de prueba.
- Suite de pruebas.

## 15. Fuera de alcance

- Pasarela de pagos.
- Edición de asientos por parte del usuario.
- Recuperación del enlace por el propio usuario (la hace un administrador).
- Envío automático de mensajes de WhatsApp: el botón solo abre la conversación.
- Despliegue a un servidor: se documenta, pero no se realiza.
