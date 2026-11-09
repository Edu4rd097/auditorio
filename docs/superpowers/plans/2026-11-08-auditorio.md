# Sistema de Auditorio — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Plataforma de registro de asistentes con asignación automática de asientos, registro de
vehículos, mapa privado por token, panel administrativo con tres roles, PDF, pulseras,
estadísticas y PWA.

**Architecture:** API REST en Django + DRF (apps por dominio en `backend/apps/`), consumida por
Angular 21 (componentes standalone) mediante un proxy de mismo origen. Los asistentes acceden a su
asiento con un token opaco cuyo sha256 se guarda en la base de datos; los administradores usan la
sesión de Django + CSRF con permisos por grupo. La privacidad se garantiza en el backend.

**Tech Stack:** Python 3.14 (`py -3.14`), Django 6, djangorestframework, drf-spectacular,
dj-database-url, python-dotenv, Pillow, reportlab, qrcode, psycopg[binary]; pytest + pytest-django.
Angular CLI 21.2, Chart.js, @angular/pwa. SQLite en local, PostgreSQL en producción.

**Spec:** `docs/superpowers/specs/2026-11-08-auditorio-design.md`

## Global Constraints

- Sin emojis en código, textos de la interfaz, correos, PDF ni documentación.
- Interfaz clara: fondo blanco, grises claros para separadores y un solo color de acento
  institucional (`--acento: #1f4e8c`). Sin tema oscuro.
- Textos de la interfaz y mensajes de error en español.
- Asientos P1–P1125. Fila 1 = P1–P45, de izquierda a derecha por bloques A–E y 9 sillas por bloque.
  Filas 1–3 (P1–P135) son `ESPECIAL`; filas 4–25 (P136–P1125) son `GENERAL`.
- El usuario nunca elige su asiento; la API ignora o rechaza cualquier campo de asiento.
- Ninguna respuesta pública incluye nombres, folios ni ocupación de terceros, ni IDs internos de
  registros.
- Los tokens se guardan solo como `sha256` hexadecimal; el token en claro se devuelve una sola vez.
- `SECURE_REFERRER_POLICY = "no-referrer"`, para que el token en la URL no se filtre por el Referer.
- CSRF compatible con Angular: `CSRF_COOKIE_NAME = "XSRF-TOKEN"`,
  `CSRF_HEADER_NAME = "HTTP_X_XSRF_TOKEN"`, con `CSRF_COOKIE_HTTPONLY = False`.
- Errores de negocio con HTTP 409 y cuerpo `{"codigo": "<duplicado|cupo_lleno>", "detalle": "<texto>"}`.
- Todo el backend se ejecuta desde `backend/` con `.venv/Scripts/python`.
- Commits con la línea final `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Nombres con acentos, mayúsculas o espacios dobles** ("José  Pérez" contra "jose perez"):
   deben contar como duplicado. Prueba en la Tarea 4 (`test_clave_unica_ignora_acentos_y_espacios`).
2. **Muchos asistentes detrás de una misma IP** (wifi del evento): el límite de peticiones no debe
   bloquear un registro normal. Las tasas se leen de `.env`, con valores por defecto altos; la
   prueba está en la Tarea 6 (`test_throttle_registro_configurable`).
3. **Teléfonos con espacios, guiones o sin lada** ("81 1234-5678"): se guardan normalizados y el
   enlace de WhatsApp usa `52` + 10 dígitos. Prueba en la Tarea 12 (`test_telefono_normaliza_y_whatsapp`).
4. **Rango casi lleno con registros simultáneos:** el último asiento se asigna una sola vez y el
   siguiente registro recibe `cupo_lleno`. Prueba en la Tarea 5 (`test_ultimo_asiento_y_cupo_lleno`).
5. **Municipio de otro estado o extranjero con estado:** se rechaza con un error en el campo.
   Prueba en la Tarea 6 (`test_municipio_de_otro_estado_rechazado`).

---

## Estructura de archivos

```
backend/
  manage.py, requirements.txt, requirements-dev.txt, .env.example, pytest.ini, conftest.py
  config/settings.py, urls.py, wsgi.py
  apps/<app>/  models.py, serializers.py, views.py, urls.py, services.py (si aplica),
               migrations/, tests/
  apps/catalogos/data/paises.csv, estados.csv, municipios.csv
  apps/documentos/comprobante.py, pulseras.py
  apps/demo/management/commands/demo_cargar.py, demo_borrar.py
frontend/src/app/
  core/       api.service.ts, auth.service.ts, guards.ts, modelos.ts
  shared/     mapa-auditorio/, procedencia/, modal-confirmacion/, tarjeta-kpi/
  publico/    inicio/, registro-general/, registro-especial/, registro-vehiculo/, mi-asiento/
  admin/      login/, layout/, mapa/, registros/, vehiculos/, estadisticas/, pulseras/, bitacora/
docs/ROLES.md, README.md
```

---

## Fase A — Backend

### Tarea 1: Proyecto Django base

**Files:**
- Create: `backend/manage.py`, `backend/config/{__init__,settings,urls,wsgi}.py`,
  `backend/requirements.txt`, `backend/requirements-dev.txt`, `backend/.env.example`,
  `backend/pytest.ini`, `backend/conftest.py`, `.gitignore`
- Test: `backend/config/tests/test_base.py`

**Interfaces:**
- Produces: `GET /api/salud/` → `{"estado": "ok"}`; settings leídos de `.env` (`DJANGO_SECRET_KEY`,
  `DJANGO_DEBUG`, `DATABASE_URL` (por defecto `sqlite:///db.sqlite3`), `ALLOWED_HOSTS`,
  `EMAIL_*`, `EVENTO_NOMBRE`, `EVENTO_FECHA`, `EVENTO_LUGAR`, `URL_PUBLICA_FRONTEND`
  (por defecto `http://localhost:4200`), `THROTTLE_REGISTRO` (por defecto `120/min`),
  `THROTTLE_MI_ASIENTO` (por defecto `60/min`)).
- Correo: `EMAIL_BACKEND` es el de consola si `EMAIL_HOST` está vacío.
- DRF por defecto: `SessionAuthentication`, `DEFAULT_PERMISSION_CLASSES = [AllowAny]` (cada vista
  administrativa declara el suyo), `drf_spectacular` como generador de esquema.
- `.gitignore`: `.venv/`, `db.sqlite3`, `media/`, `.env`, `.demo-credenciales.txt`,
  `node_modules/`, `dist/`, `.angular/`.

- [ ] **Step 1:** Crear el venv (`py -3.14 -m venv backend/.venv`) e instalar `requirements-dev.txt`.
- [ ] **Step 2: Escribir la prueba que falla**

```python
def test_salud(client):
    r = client.get("/api/salud/")
    assert r.status_code == 200 and r.json() == {"estado": "ok"}

def test_referrer_policy(client):
    assert client.get("/api/salud/")["Referrer-Policy"] == "no-referrer"
```

- [ ] **Step 3:** Ejecutar `.venv/Scripts/python -m pytest config -q`. Esperado: FAIL.
- [ ] **Step 4:** Implementar los settings, las URLs (`/api/`, `/api/esquema/`, `/api/docs/`) y la
  vista de salud.
- [ ] **Step 5:** Ejecutar las pruebas. Esperado: PASS. También debe pasar `manage.py check` sin
  errores.
- [ ] **Step 6:** Commit `Proyecto Django base`.

### Tarea 2: Catálogos geográficos

**Files:**
- Create: `apps/catalogos/{models,serializers,views,urls}.py`,
  `apps/catalogos/data/{paises,estados,municipios}.csv`,
  `apps/catalogos/migrations/0002_cargar_catalogos.py`
- Test: `apps/catalogos/tests/test_catalogos.py`

**Interfaces:**
- Produces:
  - `Pais(nombre, iso2 unique)`.
  - `Estado(nombre, clave_inegi unique, pais FK)`.
  - `Municipio(nombre, clave_inegi, estado FK)`, con `unique(estado, clave_inegi)`.
  - Constante `apps.catalogos.models.ISO_MEXICO = "MX"`.
  - Endpoints:
    - `GET /api/catalogos/paises/` → `[{id, nombre, iso2}]`, ordenado por nombre, con México
      primero.
    - `GET /api/catalogos/estados/` → `[{id, nombre}]`.
    - `GET /api/catalogos/estados/<id>/municipios/` → `[{id, nombre}]`.

- [ ] **Step 1:** Conseguir el catálogo de municipios del INEGI (Catálogo Único de Claves AGEEML).
  **Antes de descargar, pedir autorización al usuario** indicando la URL y el tamaño. Convertirlo a
  `municipios.csv` (`clave_estado,clave_municipio,nombre`). Si no se consigue el catálogo oficial,
  detenerse y avisar; no inventar municipios. Escribir `paises.csv` (ISO-3166, nombres en
  español) y `estados.csv` (32 entidades).
- [ ] **Step 2: Escribir la prueba que falla**

```python
def test_catalogo_mexico(db):
    mx = Pais.objects.get(iso2="MX")
    assert Estado.objects.filter(pais=mx).count() == 32
    assert Municipio.objects.count() >= 2460
    assert Municipio.objects.filter(estado__nombre="Nuevo León", nombre="Monterrey").exists()

def test_endpoint_paises_mexico_primero(client, db):
    assert client.get("/api/catalogos/paises/").json()[0]["iso2"] == "MX"

def test_municipios_por_estado(client, db):
    nl = Estado.objects.get(nombre="Nuevo León")
    datos = client.get(f"/api/catalogos/estados/{nl.id}/municipios/").json()
    assert len(datos) == 51
```

- [ ] **Step 3:** Ejecutar las pruebas. Esperado: FAIL.
- [ ] **Step 4:** Implementar los modelos, la migración de datos que lee los CSV y las vistas de
  solo lectura.
- [ ] **Step 5:** Ejecutar las pruebas. Esperado: PASS.
- [ ] **Step 6:** Commit `Catálogos de países, estados y municipios`.

### Tarea 3: Asientos y plano público

**Files:**
- Create: `apps/auditorio/{models,serializers,views,urls}.py`,
  `apps/auditorio/migrations/0002_generar_asientos.py`
- Test: `apps/auditorio/tests/test_asientos.py`

**Interfaces:**
- Produces:
  - `Asiento(numero unique 1..1125, etiqueta "P<n>", fila 1..25, bloque "A".."E", posicion 1..9,
    tipo)`, con `Asiento.Tipo.ESPECIAL = "ESPECIAL"` y `Asiento.Tipo.GENERAL = "GENERAL"`.
  - Constantes `BLOQUES = "ABCDE"`, `FILAS = 25`, `SILLAS_POR_BLOQUE = 9`, `FILAS_ESPECIALES = 3`.
  - Función `datos_asiento(asiento) -> dict` que devuelve
    `{"etiqueta", "numero", "fila", "bloque", "posicion"}`. La reutilizan las tareas 6, 8 y 11.
  - `GET /api/auditorio/plano/` → `{"bloques": [...], "filas": 25, "sillas_por_bloque": 9,
    "asientos": [{numero, etiqueta, fila, bloque, posicion, tipo}]}`.
- Fórmula: `n = (fila-1)*45 + indice_bloque*9 + posicion`.

- [ ] **Step 1: Escribir la prueba que falla**

```python
@pytest.mark.parametrize("n,fila,bloque,pos,tipo", [
    (1, 1, "A", 1, "ESPECIAL"), (45, 1, "E", 9, "ESPECIAL"), (46, 2, "A", 1, "ESPECIAL"),
    (135, 3, "E", 9, "ESPECIAL"), (136, 4, "A", 1, "GENERAL"), (1125, 25, "E", 9, "GENERAL")])
def test_numeracion(db, n, fila, bloque, pos, tipo):
    a = Asiento.objects.get(numero=n)
    assert (a.etiqueta, a.fila, a.bloque, a.posicion, a.tipo) == (f"P{n}", fila, bloque, pos, tipo)

def test_total(db):
    assert Asiento.objects.count() == 1125

def test_plano_sin_ocupacion(client, db):
    cuerpo = client.get("/api/auditorio/plano/").content.decode()
    for prohibido in ("ocupado", "nombre", "folio", "registro"):
        assert prohibido not in cuerpo
```

- [ ] **Step 2:** Ejecutar las pruebas. Esperado: FAIL.
- [ ] **Step 3:** Implementar el modelo, la migración que genera los asientos y la vista del plano
  (cacheable, `Cache-Control: public, max-age=3600`).
- [ ] **Step 4:** Ejecutar las pruebas. Esperado: PASS.
- [ ] **Step 5:** Commit `Asientos del auditorio y plano público`.

### Tarea 4: Modelos de registro, normalización, folio y token

**Files:**
- Create: `apps/registros/{models,utils}.py`
- Test: `apps/registros/tests/test_utils.py`, `apps/registros/tests/test_modelos.py`

**Interfaces:**
- Produces (`apps/registros/utils.py`):
  - `normalizar(texto: str) -> str`: minúsculas, sin acentos (NFKD), espacios colapsados, sin
    espacios al inicio ni al final.
  - `clave_general(nombres, ap_pat, ap_mat, pais_id, estado_id|None, municipio_id|None) -> str`.
  - `nuevo_token() -> tuple[str, str]`, que devuelve `(token_claro, sha256_hex)` con
    `secrets.token_urlsafe(32)`.
  - `hash_token(token: str) -> str`.
  - `nuevo_folio(prefijo: str) -> str`: `"G-"` o `"E-"` seguido de 6 caracteres del alfabeto
    `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`.
- Produces (`models.py`):
  - `AsistenteGeneral(nombres, apellido_paterno, apellido_materno, pais FK, estado FK null,
    municipio FK null, clave_unica unique, asiento OneToOne(Asiento, PROTECT) unique,
    folio unique, token_hash unique, es_demo bool, creado)`, con la propiedad `nombre_completo`.
  - `UsuarioEspecial(nombre_completo, correo unique, pais FK, estado FK null, asiento OneToOne,
    folio unique, token_hash unique, es_demo, creado)`.
  - Un asiento no puede estar en ambos modelos a la vez: lo garantiza la Tarea 5, porque cada
    tipo usa un rango distinto, y además hay una prueba que lo comprueba.

- [ ] **Step 1: Escribir la prueba que falla**

```python
def test_clave_unica_ignora_acentos_y_espacios():
    assert clave_general("José  Luis", "Pérez", "GARCÍA", 1, 2, 3) == \
           clave_general("jose luis", "perez", "garcia ", 1, 2, 3)

def test_token_hash():
    claro, h = nuevo_token()
    assert len(claro) >= 43 and hash_token(claro) == h and claro not in h

def test_folio_formato():
    assert re.fullmatch(r"G-[A-HJ-NP-Z2-9]{6}", nuevo_folio("G"))

def test_correo_unico(db, especial_factory):
    especial_factory(correo="a@b.test")
    with pytest.raises(IntegrityError):
        especial_factory(correo="a@b.test")
```

`especial_factory` y `general_factory` se definen en `conftest.py` y crean registros válidos
con el siguiente asiento libre. Las reutilizan las tareas 8 a 15.

- [ ] **Step 2:** Ejecutar las pruebas. Esperado: FAIL.
- [ ] **Step 3:** Implementar `utils.py`, los modelos y las migraciones. El correo se guarda en
  minúsculas desde `save()`.
- [ ] **Step 4:** Ejecutar las pruebas. Esperado: PASS.
- [ ] **Step 5:** Commit `Modelos de registro y utilidades`.

### Tarea 5: Servicio de asignación de asientos

**Files:**
- Create: `apps/registros/services.py`
- Test: `apps/registros/tests/test_asignacion.py`

**Interfaces:**
- Consumes: modelos de las Tareas 3 y 4.
- Produces:
  - `class CupoLleno(Exception)` y `class RegistroDuplicado(Exception)`.
  - `registrar_general(datos: dict, es_demo=False) -> tuple[AsistenteGeneral, str]`, que
    devuelve el registro y el token en claro.
  - `registrar_especial(datos: dict, es_demo=False) -> tuple[UsuarioEspecial, str]`.
  - `datos` ya viene validado: llaves con el nombre de los campos y objetos de modelo para las FK.
- Algoritmo: dentro de `transaction.atomic()`, `primer_libre(tipo)` busca el `Asiento` de menor
  número del tipo que no esté asignado a ningún registro (en PostgreSQL usa
  `select_for_update(skip_locked=True)`). Luego crea el registro. Si hay un `IntegrityError`, se
  revisa qué restricción falló:
  - si fue el asiento, reintenta hasta 5 veces;
  - si fue `clave_unica` o `correo`, lanza `RegistroDuplicado`;
  - si fue `folio` o `token_hash`, regenera el valor y reintenta.
  Si no hay asientos libres, lanza `CupoLleno`.

- [ ] **Step 1: Escribir la prueba que falla**

```python
def test_generales_empiezan_en_p136(db, datos_general):
    a, _ = registrar_general(datos_general("Ana"))
    b, _ = registrar_general(datos_general("Beto"))
    assert (a.asiento.numero, b.asiento.numero) == (136, 137)

def test_especiales_en_filas_1_a_3(db, datos_especial):
    e, _ = registrar_especial(datos_especial("x@e.test"))
    assert e.asiento.numero == 1

def test_ultimo_asiento_y_cupo_lleno(db, llenar_generales, datos_general):
    llenar_generales(hasta=1124)
    ultimo, _ = registrar_general(datos_general("Ultimo"))
    assert ultimo.asiento.numero == 1125
    with pytest.raises(CupoLleno):
        registrar_general(datos_general("Sobra"))

def test_reintenta_si_asiento_ganado_por_otro(db, datos_general, monkeypatch):
    # forzar que primer_libre devuelva P136 ya tomado la primera vez
    ...
    assert nuevo.asiento.numero == 137

def test_duplicado_general(db, datos_general):
    registrar_general(datos_general("Ana"))
    with pytest.raises(RegistroDuplicado):
        registrar_general(datos_general("ANA"))
```

`llenar_generales(hasta)` hace un `bulk_create` de registros demo desde P136 hasta el número dado.

- [ ] **Step 2:** Ejecutar las pruebas. Esperado: FAIL.
- [ ] **Step 3:** Implementar `services.py`.
- [ ] **Step 4:** Ejecutar las pruebas. Esperado: PASS.
- [ ] **Step 5:** Commit `Asignación automática de asientos`.

### Tarea 6: Endpoint de registro general

**Files:**
- Create: `apps/registros/{serializers,views,urls}.py`
- Test: `apps/registros/tests/test_api_general.py`

**Interfaces:**
- Consumes: `registrar_general`, `datos_asiento`.
- Produces:
  - `POST /api/registros/general/` con el cuerpo
    `{nombres, apellido_paterno, apellido_materno, pais, estado?, municipio?}` (IDs).
  - Respuesta 201:
    `{"folio", "nombre_completo", "tipo": "GENERAL", "asiento": datos_asiento(...), "token",
    "url_privada": f"{URL_PUBLICA_FRONTEND}/mi-asiento/{token}"}`.
  - 400 con errores por campo; 409 `duplicado` o `cupo_lleno`.
  - Throttle con alcance `registro` (`ScopedRateThrottle`).
  - Helper `respuesta_registro(registro, token) -> dict` en `views.py`, que reutiliza la Tarea 7.

- [ ] **Step 1: Escribir la prueba que falla**

```python
def test_mexicano_requiere_estado_y_municipio(api, mx):
    r = api.post(URL, {**BASE, "pais": mx.id})
    assert r.status_code == 400 and "estado" in r.json()

def test_extranjero_sin_estado_ok(api, pais_es):
    r = api.post(URL, {**BASE, "pais": pais_es.id})
    assert r.status_code == 201 and r.json()["asiento"]["etiqueta"] == "P136"

def test_extranjero_con_estado_rechazado(api, pais_es, nl):
    assert api.post(URL, {**BASE, "pais": pais_es.id, "estado": nl.id}).status_code == 400

def test_municipio_de_otro_estado_rechazado(api, mx, nl, municipio_jalisco):
    r = api.post(URL, {**BASE, "pais": mx.id, "estado": nl.id, "municipio": municipio_jalisco.id})
    assert r.status_code == 400 and "municipio" in r.json()

def test_no_acepta_asiento_del_cliente(api, pais_es):
    r = api.post(URL, {**BASE, "pais": pais_es.id, "asiento": 5})
    assert r.json()["asiento"]["numero"] == 136

def test_duplicado_409(api, pais_es):
    api.post(URL, {**BASE, "pais": pais_es.id})
    r = api.post(URL, {**BASE, "pais": pais_es.id})
    assert r.status_code == 409 and r.json()["codigo"] == "duplicado"

def test_throttle_registro_configurable(settings):
    assert settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]["registro"] == "120/min"
```

- [ ] **Step 2:** Ejecutar las pruebas. Esperado: FAIL.
- [ ] **Step 3:** Implementar el serializer, que valida en `validate()` según `pais.iso2 == "MX"`,
  recorta espacios y exige nombres no vacíos de 120 caracteres como máximo. Implementar también la
  vista.
- [ ] **Step 4:** Ejecutar las pruebas. Esperado: PASS.
- [ ] **Step 5:** Commit `Registro de asistentes generales`.

### Tarea 7: Endpoint de registro especial y correo

**Files:**
- Modify: `apps/registros/{serializers,views,urls}.py`
- Create: `apps/registros/correo.py`, `apps/registros/templates/registros/correo_especial.{txt,html}`
- Test: `apps/registros/tests/test_api_especial.py`

**Interfaces:**
- Consumes: `registrar_especial`, `respuesta_registro`; `registrar(...)` de la Tarea 10. Si se
  implementa antes de la Tarea 10, el fallo de correo se registra con `logging` y se migra a
  `registrar` en la Tarea 10.
- Produces:
  - `POST /api/registros/especial/` con el cuerpo `{nombre_completo, correo, pais, estado?}`.
  - La respuesta tiene la misma forma que la de la Tarea 6, con `"tipo": "ESPECIAL"`.
  - `enviar_confirmacion(registro, token) -> bool`.

- [ ] **Step 1: Escribir la prueba que falla**

```python
def test_especial_asigna_p1_y_envia_correo(api, mx, nl, mailoutbox):
    r = api.post(URL_E, {"nombre_completo": "Laura Ríos", "correo": "Laura@Ejemplo.test",
                         "pais": mx.id, "estado": nl.id})
    assert r.status_code == 201 and r.json()["asiento"]["etiqueta"] == "P1"
    assert len(mailoutbox) == 1 and "P1" in mailoutbox[0].body
    assert "/mi-asiento/" in mailoutbox[0].body

def test_correo_duplicado_insensible_a_mayusculas(api, pais_es):
    api.post(URL_E, {"nombre_completo": "A", "correo": "a@x.test", "pais": pais_es.id})
    r = api.post(URL_E, {"nombre_completo": "B", "correo": "A@X.TEST", "pais": pais_es.id})
    assert r.status_code == 409

def test_falla_de_correo_no_revierte(api, pais_es, settings):
    settings.EMAIL_BACKEND = "apps.registros.tests.backend_roto.Backend"
    r = api.post(URL_E, {"nombre_completo": "C", "correo": "c@x.test", "pais": pais_es.id})
    assert r.status_code == 201
```

- [ ] **Step 2:** Ejecutar las pruebas. Esperado: FAIL.
- [ ] **Step 3:** Implementar el serializer (México exige estado; otro país no lleva estado), la
  vista, el envío del correo después del commit (`transaction.on_commit`) y las plantillas con
  `EVENTO_*`.
- [ ] **Step 4:** Ejecutar las pruebas. Esperado: PASS.
- [ ] **Step 5:** Commit `Registro de usuarios especiales con correo`.

### Tarea 8: Mi asiento y comprobante PDF

**Files:**
- Create: `apps/registros/mi_asiento.py`, `apps/documentos/comprobante.py`
- Modify: `apps/registros/urls.py`
- Test: `apps/registros/tests/test_mi_asiento.py`, `apps/documentos/tests/test_comprobante.py`

**Interfaces:**
- Produces:
  - `buscar_por_token(token) -> AsistenteGeneral | UsuarioEspecial | None`, que busca por el
    hash en ambos modelos.
  - `GET /api/mi-asiento/<token>/` → `{"folio", "nombre_completo", "tipo",
    "asiento": datos_asiento(...)}`. Si no existe, responde 404 `{"detalle": "No encontrado"}`.
    Throttle `mi_asiento`.
  - `GET /api/mi-asiento/<token>/comprobante.pdf` → `application/pdf`.
  - `generar_comprobante(registro, token) -> bytes`, que dibuja: evento, nombre, asiento grande,
    bloque/fila, folio, tipo, QR con la URL privada y la miniatura del plano con solo su asiento
    resaltado.

- [ ] **Step 1: Escribir la prueba que falla**

```python
def test_solo_devuelve_lo_propio(api, general_factory):
    g1, t1 = general_factory(); general_factory()
    datos = api.get(f"/api/mi-asiento/{t1}/").json()
    assert datos["asiento"]["etiqueta"] == g1.asiento.etiqueta
    assert set(datos) == {"folio", "nombre_completo", "tipo", "asiento"}

def test_token_alterado_404(api, general_factory):
    _, t = general_factory()
    assert api.get(f"/api/mi-asiento/{t[:-1]}x/").status_code == 404

def test_no_hay_ruta_por_id(api, general_factory):
    g, _ = general_factory()
    assert api.get(f"/api/mi-asiento/{g.id}/").status_code == 404

def test_pdf(api, general_factory):
    _, t = general_factory()
    r = api.get(f"/api/mi-asiento/{t}/comprobante.pdf")
    assert r["Content-Type"] == "application/pdf" and r.content.startswith(b"%PDF")
```

- [ ] **Step 2:** Ejecutar las pruebas. Esperado: FAIL.
- [ ] **Step 3:** Implementar con ReportLab y `qrcode`. Para comprobar que el PDF contiene la
  etiqueta del asiento, se compara el texto extraído con `pypdf`, que va en `requirements-dev`.
- [ ] **Step 4:** Ejecutar las pruebas. Esperado: PASS.
- [ ] **Step 5:** Commit `Consulta privada de asiento y comprobante PDF`.

### Tarea 9: Vehículos — modelo y registro público

**Files:**
- Create: `apps/vehiculos/{models,serializers,views,urls,utils}.py`
- Test: `apps/vehiculos/tests/test_registro.py`

**Interfaces:**
- Produces:
  - `Vehiculo(propietario, marca, modelo, anio, placas unique, foto ImageField(upload_to con
    nombre uuid4), telefono, es_demo, creado)`.
  - `normalizar_placas(s) -> str`.
  - `normalizar_telefono(s) -> str`: los 10 dígitos mexicanos se guardan como `+52XXXXXXXXXX`; se
    acepta E.164 de 8 a 15 dígitos; cualquier otro formato da `ValidationError`.
  - `enlace_whatsapp(tel) -> str` (`https://wa.me/<solo dígitos>`) y
    `enlace_llamada(tel) -> str` (`tel:<+...>`).
  - `POST /api/vehiculos/` (multipart) → 201 `{"placas", "propietario"}` (sin la URL de la foto).
    Throttle `registro`.

- [ ] **Step 1: Escribir la prueba que falla**

```python
def test_telefono_normaliza_y_whatsapp():
    assert normalizar_telefono("81 1234-5678") == "+528112345678"
    assert enlace_whatsapp("+528112345678") == "https://wa.me/528112345678"

def test_placas_duplicadas_otro_formato(api, foto_png):
    api.post(URL_V, {**VEH, "placas": "ABC-123-D", "foto": foto_png()}, format="multipart")
    r = api.post(URL_V, {**VEH, "placas": "abc 123 d", "foto": foto_png()}, format="multipart")
    assert r.status_code == 409

@pytest.mark.parametrize("anio", [1949, date.today().year + 2])
def test_anio_invalido(api, foto_png, anio): ...  # 400 con "anio"

def test_foto_no_imagen_rechazada(api):  # .png con contenido de texto -> 400 "foto"
def test_foto_mayor_5mb_rechazada(api):  # 400 "foto"
def test_todos_obligatorios(api):        # cuerpo vacío -> 400 con los 7 campos
```

- [ ] **Step 2:** Ejecutar las pruebas. Esperado: FAIL.
- [ ] **Step 3:** Implementar. La foto se valida con `Image.open().verify()`, se aceptan los
  formatos JPEG, PNG y WEBP, y el tamaño máximo es `5 * 1024 * 1024`.
- [ ] **Step 4:** Ejecutar las pruebas. Esperado: PASS.
- [ ] **Step 5:** Commit `Registro de vehículos`.

### Tarea 10: Cuentas, roles, permisos y auditoría

**Files:**
- Create: `apps/cuentas/{models,permisos,views,urls}.py`,
  `apps/cuentas/migrations/0002_roles.py`, `apps/auditoria/{models,services,views,urls}.py`
- Test: `apps/cuentas/tests/test_auth.py`, `apps/auditoria/tests/test_auditoria.py`

**Interfaces:**
- Produces:
  - Modelo sin tabla `cuentas.PermisoSistema` (`managed=False`, `default_permissions=()`) con los
    permisos `ver_asientos`, `ver_asistentes`, `gestionar_asistentes`, `ver_vehiculos`,
    `ver_estadisticas`, `generar_pulseras` y `ver_auditoria`.
  - Grupos `Administrador General`, `Administrador de Vehículos` y
    `Administrador de Asientos y Estadísticas`, con la matriz de la sección 8 de la spec.
  - `requiere(*codenames) -> type[BasePermission]`: exige un usuario autenticado y activo con
    todos los permisos indicados (`cuentas.<codename>`). Si no hay sesión responde 403; si falta
    el permiso, también 403.
  - `POST /api/auth/login/` `{usuario, contrasena}` → 200 con el cuerpo de `yo`. Si las
    credenciales son incorrectas responde 400 con un mensaje genérico. Throttle `login` de
    `10/min`.
  - `POST /api/auth/logout/`.
  - `GET /api/auth/yo/` → `{"usuario", "rol", "permisos": [codenames]}`, o 403.
  - `GET /api/auth/csrf/`: entrega la cookie `XSRF-TOKEN`.
  - `RegistroAuditoria(usuario FK null, accion, objeto, ip, detalle JSON, fecha)`.
  - `registrar(request|None, accion: str, objeto: str = "", detalle: dict | None = None)`.
  - `GET /api/admin/auditoria/` (paginado, requiere `ver_auditoria`).
  - Comando `crear_admin --usuario X --rol {general|vehiculos|asientos}`, que pide la contraseña
    por consola.

- [ ] **Step 1: Escribir la prueba que falla**

```python
def test_matriz_de_roles(db):
    assert permisos_de("Administrador de Vehículos") == {"ver_vehiculos"}
    assert "ver_vehiculos" not in permisos_de("Administrador de Asientos y Estadísticas")
    assert len(permisos_de("Administrador General")) == 7

def test_login_y_yo(api, admin_factory):
    admin_factory("vehi", "vehiculos", contrasena="Prueba-123456")
    api.post("/api/auth/login/", {"usuario": "vehi", "contrasena": "Prueba-123456"})
    assert api.get("/api/auth/yo/").json()["permisos"] == ["ver_vehiculos"]

def test_login_queda_en_bitacora(api, admin_factory):  # accion == "login"
def test_auditoria_solo_general(api_como):             # rol asientos -> 403
```

`admin_factory(usuario, rol, contrasena)` y `api_como(rol)` (un cliente con sesión iniciada) se
definen en `conftest.py` y los reutilizan las tareas 11 a 15.

- [ ] **Step 2:** Ejecutar las pruebas. Esperado: FAIL.
- [ ] **Step 3:** Implementar, y migrar el registro de fallos de correo de la Tarea 7 a
  `registrar(None, "correo_fallido", folio)`.
- [ ] **Step 4:** Ejecutar las pruebas. Esperado: PASS.
- [ ] **Step 5:** Commit `Roles, permisos, sesión y auditoría`.

### Tarea 11: Endpoints administrativos de asientos y registros

**Files:**
- Create: `apps/registros/admin_views.py`, `apps/registros/admin_urls.py`
- Test: `apps/registros/tests/test_admin.py`

**Interfaces:**
- Produces:
  - `GET /api/admin/asientos/` (`ver_asientos`) →
    `[{numero, etiqueta, fila, bloque, posicion, tipo, ocupado, registro: {nombre_completo,
    folio, tipo} | null}]`.
  - `GET /api/admin/registros/generales/?q=&pagina=` y `.../especiales/` (`ver_asistentes`):
    paginados de 50 en 50. Las filas incluyen el id, el nombre, el asiento, el folio, la
    procedencia y la fecha; los especiales incluyen además el correo.
  - `POST /api/admin/registros/<general|especial>/<id>/reemitir-enlace/`
    (`gestionar_asistentes`) → `{"token", "url_privada"}`. Invalida el token anterior.
  - Cada consulta de listado y cada reemisión se registran en la auditoría.

- [ ] **Step 1: Escribir la prueba que falla**

```python
def test_sin_sesion_403(api):
    assert api.get("/api/admin/asientos/").status_code == 403

def test_admin_vehiculos_no_ve_asientos(api_como):
    assert api_como("vehiculos").get("/api/admin/asientos/").status_code == 403

def test_admin_asientos_ve_ocupacion(api_como, general_factory):
    g, _ = general_factory()
    fila = next(a for a in api_como("asientos").get("/api/admin/asientos/").json()
                if a["numero"] == g.asiento.numero)
    assert fila["ocupado"] and fila["registro"]["nombre_completo"] == g.nombre_completo

def test_reemitir_invalida_anterior(api_como, api, general_factory):
    g, viejo = general_factory()
    nuevo = api_como("general").post(f"/api/admin/registros/general/{g.id}/reemitir-enlace/").json()["token"]
    assert api.get(f"/api/mi-asiento/{viejo}/").status_code == 404
    assert api.get(f"/api/mi-asiento/{nuevo}/").status_code == 200

def test_admin_asientos_no_puede_reemitir(api_como, general_factory): ...  # 403
```

- [ ] **Step 2:** Ejecutar las pruebas. Esperado: FAIL.
- [ ] **Step 3:** Implementar. La búsqueda `q` filtra por nombre, folio o etiqueta de asiento.
- [ ] **Step 4:** Ejecutar las pruebas. Esperado: PASS.
- [ ] **Step 5:** Commit `Panel administrativo de asientos y registros (API)`.

### Tarea 12: Vehículos — API administrativa y foto protegida

**Files:**
- Modify: `apps/vehiculos/{views,urls}.py`
- Test: `apps/vehiculos/tests/test_admin.py`

**Interfaces:**
- Produces:
  - `GET /api/admin/vehiculos/?q=` (`ver_vehiculos`): `q` busca en propietario y en placas
    normalizadas. Respuesta paginada de 30 con `{id, propietario, marca, modelo, anio, placas,
    telefono, whatsapp, llamada, foto_url, creado}`.
  - `GET /api/admin/vehiculos/<id>/foto/` (`ver_vehiculos`): entrega el archivo con
    `FileResponse`.
  - `MEDIA_URL` no se publica en `urls.py`.

- [ ] **Step 1: Escribir la prueba que falla**

```python
def test_busqueda_por_placas_con_otro_formato(api_como, vehiculo_factory):
    vehiculo_factory(placas="XYZ987A")
    r = api_como("vehiculos").get("/api/admin/vehiculos/?q=xyz-987")
    assert r.json()["resultados"][0]["placas"] == "XYZ987A"

def test_admin_asientos_no_ve_vehiculos(api_como):
    assert api_como("asientos").get("/api/admin/vehiculos/").status_code == 403

def test_foto_requiere_permiso(api, api_como, vehiculo_factory):
    v = vehiculo_factory()
    assert api.get(f"/api/admin/vehiculos/{v.id}/foto/").status_code == 403
    assert api_como("vehiculos").get(f"/api/admin/vehiculos/{v.id}/foto/").status_code == 200

def test_media_no_publico(client, vehiculo_factory):
    v = vehiculo_factory()
    assert client.get("/media/" + v.foto.name).status_code == 404
```

- [ ] **Step 2:** Ejecutar las pruebas. Esperado: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Ejecutar las pruebas. Esperado: PASS.
- [ ] **Step 5:** Commit `Panel de vehículos (API)`.

### Tarea 13: Estadísticas

**Files:**
- Create: `apps/estadisticas/{services,views,urls}.py`
- Test: `apps/estadisticas/tests/test_estadisticas.py`

**Interfaces:**
- Produces:
  - `GET /api/admin/estadisticas/` (`ver_estadisticas`) →
    `{"totales": {"registrados", "especiales", "generales", "ocupados", "disponibles",
    "vehiculos"?}, "por_pais": [...], "por_estado": [...], "por_municipio": [...]}`.
  - Cada lista se ordena de mayor a menor y sus elementos tienen la forma
    `{"nombre", "total", "porcentaje"}` (con un decimal). `por_municipio` se limita a 50 y su
    nombre tiene la forma `"<municipio>, <estado>"`.
  - `vehiculos` solo aparece si el usuario tiene `ver_vehiculos`.
  - Los especiales cuentan por país y estado; para municipio solo cuentan los generales.

- [ ] **Step 1: Escribir la prueba que falla**

```python
def test_totales_coinciden(api_como, general_factory, especial_factory):
    for _ in range(3): general_factory()
    especial_factory()
    t = api_como("asientos").get("/api/admin/estadisticas/").json()["totales"]
    assert (t["generales"], t["especiales"], t["ocupados"], t["disponibles"]) == (3, 1, 4, 1121)
    assert "vehiculos" not in t

def test_general_ve_vehiculos(api_como):
    assert "vehiculos" in api_como("general").get("/api/admin/estadisticas/").json()["totales"]

def test_admin_vehiculos_sin_estadisticas(api_como): ...  # 403
def test_porcentajes_suman_100(api_como, ...): ...        # suma de por_pais ~ 100.0
```

- [ ] **Step 2:** Ejecutar las pruebas. Esperado: FAIL.
- [ ] **Step 3:** Implementar con `values().annotate(Count)`.
- [ ] **Step 4:** Ejecutar las pruebas. Esperado: PASS.
- [ ] **Step 5:** Commit `Estadísticas de asistentes`.

### Tarea 14: Pulseras

**Files:**
- Create: `apps/documentos/pulseras.py`, `apps/documentos/{views,urls}.py`
- Test: `apps/documentos/tests/test_pulseras.py`

**Interfaces:**
- Produces:
  - `generar_pulseras(registros: list) -> bytes`: hoja carta vertical con tiras de
    254 × 25 mm (horizontales, 8 por página y margen de 10 mm). Cada tira lleva el nombre del
    evento, el nombre completo, el asiento en tamaño grande, el folio, el tipo y una línea de
    corte.
  - `GET /api/admin/pulseras.pdf?tipo=general|especial|todos&folios=F1,F2`
    (`generar_pulseras`): si se pasan folios, se usan esos; si no, se genera todo el tipo,
    ordenado por número de asiento. Se registra en la auditoría con el número de pulseras.

- [ ] **Step 1: Escribir la prueba que falla**

```python
def test_pulsera_individual(api_como, general_factory):
    g, _ = general_factory()
    r = api_como("general").get(f"/api/admin/pulseras.pdf?folios={g.folio}")
    assert r.status_code == 200 and g.asiento.etiqueta in texto_pdf(r.content)

def test_lote_por_tipo_paginas(api_como, general_factory):
    for _ in range(9): general_factory()
    assert paginas_pdf(api_como("general").get("/api/admin/pulseras.pdf?tipo=general").content) == 2

def test_admin_asientos_no_genera_pulseras(api_como): ...  # 403
```

- [ ] **Step 2:** Ejecutar las pruebas. Esperado: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Ejecutar las pruebas. Esperado: PASS.
- [ ] **Step 5:** Commit `Generación de pulseras`.

### Tarea 15: Datos de demostración

**Files:**
- Create: `apps/demo/{__init__,apps,datos}.py`,
  `apps/demo/management/commands/{demo_cargar,demo_borrar}.py`
- Test: `apps/demo/tests/test_demo.py`

**Interfaces:**
- Produces:
  - `demo_cargar [--vehiculos 150] [--semilla 2026]`. Usa listas de nombres y apellidos
    hispanos con una semilla fija. Reparto de procedencia: 70 % México con estado y municipio
    reales, 30 % repartido en 12 países. Llena 135 especiales (`correo demo.<n>@ejemplo.test`) y
    990 generales con `bulk_create`. Crea los vehículos con una foto placeholder de 640×400
    generada con Pillow y el texto "DEMO".
  - Crea los admins `demo_general`, `demo_vehiculos` y `demo_asientos` con contraseñas de
    `secrets.token_urlsafe(12)`. Las imprime una vez y las escribe en
    `backend/.demo-credenciales.txt`.
  - Si ya hay datos demo, se niega a correr, salvo que se pase `--reiniciar`.
  - `demo_borrar [--forzar]` elimina solo `es_demo=True`, las fotos demo y los admins `demo_*`.
    Si `DEBUG=False` y no se pasa `--forzar`, termina con error.

- [ ] **Step 1: Escribir la prueba que falla**

```python
def test_llena_todo(db, tmp_path, settings):
    settings.MEDIA_ROOT = tmp_path
    call_command("demo_cargar", vehiculos=5)
    assert AsistenteGeneral.objects.count() == 990 and UsuarioEspecial.objects.count() == 135
    assert not Asiento.objects.filter(asistentegeneral=None, usuarioespecial=None).exists()

def test_borrar_respeta_reales(db, tmp_path, settings, general_factory):
    settings.MEDIA_ROOT = tmp_path
    call_command("demo_cargar", vehiculos=2)
    ...  # liberar un asiento demo y crear un real con general_factory
    call_command("demo_borrar")
    assert AsistenteGeneral.objects.count() == 1 and Vehiculo.objects.count() == 0

def test_borrar_bloqueado_sin_debug(db, settings):
    settings.DEBUG = False
    with pytest.raises(CommandError):
        call_command("demo_borrar")
```

- [ ] **Step 2:** Ejecutar las pruebas. Esperado: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Ejecutar las pruebas y después toda la suite del backend
  (`.venv/Scripts/python -m pytest -q`). Esperado: todo PASS.
- [ ] **Step 5:** Commit `Datos de demostración`.

---

## Fase B — Frontend

Pruebas del frontend: `npx ng test --watch=false` con el runner por defecto de Angular 21. Cada
tarea cubre su lógica con pruebas unitarias y al final se verifica en el navegador (Tarea 22).

### Tarea 16: Proyecto Angular, tema y servicios base

**Files:**
- Create: `frontend/` (`ng new frontend --routing --style=css --ssr=false --skip-git`),
  `frontend/proxy.conf.json` (`/api` → `http://127.0.0.1:8000`), `src/styles.css` (variables
  `--acento`, `--fondo: #ffffff`, `--gris-borde: #e5e7eb`, `--texto: #1f2937`,
  `--exito: #2e7d4f`, `--error: #b42318`; tipografía Inter de Google Fonts),
  `src/app/core/{api.service,auth.service,guards,modelos}.ts`, `src/app/app.routes.ts`
- Test: `src/app/core/auth.service.spec.ts`

**Interfaces:**
- Produces:
  - `modelos.ts`: `Pais`, `Estado`, `Municipio`, `AsientoPlano`, `AsientoDatos`,
    `RespuestaRegistro`, `MiAsiento`, `AsientoAdmin`, `Vehiculo`, `Estadisticas` y `Yo`,
    reflejando las respuestas de las Tareas 2 a 14.
  - `ApiService`: un método por endpoint, con `provideHttpClient(withXsrfConfiguration({cookieName:
    'XSRF-TOKEN', headerName: 'X-XSRF-TOKEN'}))`.
  - `AuthService`: `yo = signal<Yo|null>`, `cargar()`, `login()`, `logout()` y
    `tiene(permiso): boolean`.
  - `requierePermiso(permiso): CanActivateFn`: sin sesión redirige a `/admin/login`; sin el
    permiso, a `/admin`.
  - `npm start` ejecuta `ng serve --proxy-config proxy.conf.json`.

- [ ] **Step 1:** Escribir `auth.service.spec.ts`: `tiene('ver_vehiculos')` es `true` solo cuando
  `yo().permisos` lo incluye. Debe fallar.
- [ ] **Step 2:** Implementar.
- [ ] **Step 3:** Ejecutar `npx ng test --watch=false` (PASS) y `npx ng build` (sin errores).
- [ ] **Step 4:** Commit `Proyecto Angular y servicios base`.

### Tarea 17: Componente de mapa del auditorio

**Files:**
- Create: `src/app/shared/mapa-auditorio/{mapa-auditorio.component.ts,html,css}`,
  `mapa-auditorio.util.ts`
- Test: `mapa-auditorio.util.spec.ts`, `mapa-auditorio.component.spec.ts`

**Interfaces:**
- Produces: `<app-mapa-auditorio>` con los inputs:
  - `modo: 'privado' | 'admin'`;
  - `plano: AsientoPlano[]`;
  - `propio?: MiAsiento` (modo privado);
  - `ocupacion?: AsientoAdmin[]` (modo admin).
  Output `seleccion = output<AsientoAdmin>()`.
- Util: `agruparPorFila(plano) -> {fila, bloques: {bloque, asientos}[]}[]`.
- Diseño visual: el de `docs/referencia/auditorio.html` (escenario con el bloque café, PÚLPITO y
  E1; bloques con pasillos), con colores claros:
  - asientos neutros `#d7dde5`;
  - asiento propio con `--acento`;
  - ocupados `#9fb8d6`;
  - libres en blanco con borde.
  Tiene zoom (slider y gesto) y desplazamiento en móvil.
- En modo privado, solo el asiento propio es un `<button>`. Los demás son `<span>` con
  `aria-hidden` y sin datos. Al hacer clic en el propio se muestra un globo con la etiqueta y el
  nombre.

- [ ] **Step 1:** Escribir las pruebas: `agruparPorFila` da 25 filas × 5 bloques × 9 sillas; en
  modo privado el DOM tiene exactamente 1 `button` y no contiene el nombre de nadie más que el
  propio. Deben fallar.
- [ ] **Step 2:** Implementar.
- [ ] **Step 3:** Ejecutar las pruebas. Esperado: PASS.
- [ ] **Step 4:** Commit `Componente de mapa del auditorio`.

### Tarea 18: Registro general, registro especial y modal de confirmación

**Files:**
- Create: `src/app/shared/procedencia/`, `src/app/shared/modal-confirmacion/`,
  `src/app/publico/{inicio,registro-general,registro-especial}/`
- Test: `procedencia.component.spec.ts`, `registro-general.component.spec.ts`

**Interfaces:**
- Consumes: `ApiService`, modelos.
- Produces:
  - `<app-procedencia [nivel]="'municipio' | 'estado'">`: un `ControlValueAccessor` que emite
    `{pais, estado?, municipio?}`. Para México muestra el estado (y el municipio si
    `nivel = 'municipio'`); para otro país los oculta y los limpia. El país tiene un buscador.
  - `<app-modal-confirmacion [respuesta]="RespuestaRegistro">`: muestra el nombre, el asiento, el
    folio, "Descargar comprobante (PDF)", "Ver mi lugar en el mapa" y la URL privada con un
    botón para copiarla, más un aviso para guardar el enlace.
  - Rutas `/` (inicio con accesos a los tres formularios), `/registro` y `/registro-especial`.
- Comportamiento:
  - el botón de enviar se desactiva mientras se envía y muestra un indicador;
  - los errores de campo del backend se muestran bajo cada campo;
  - un 409 se muestra como un aviso arriba del formulario;
  - sin conexión (`navigator.onLine === false` o error de estado 0) aparece "Sin conexión. Tu
    registro no se guardó." y no se abre el modal.

- [ ] **Step 1:** Escribir las pruebas:
  - al elegir un país distinto de MX se ocultan y limpian el estado y el municipio;
  - con MX, el formulario es inválido sin municipio;
  - un error HTTP 0 no abre el modal.
  Deben fallar.
- [ ] **Step 2:** Implementar.
- [ ] **Step 3:** Ejecutar las pruebas. Esperado: PASS.
- [ ] **Step 4:** Commit `Formularios de registro general y especial`.

### Tarea 19: Página Mi asiento y registro de vehículos

**Files:**
- Create: `src/app/publico/mi-asiento/`, `src/app/publico/registro-vehiculo/`
- Test: `mi-asiento.component.spec.ts`, `registro-vehiculo.component.spec.ts`

**Interfaces:**
- Produces:
  - Ruta `/mi-asiento/:token`: pide `mi-asiento` y `plano` y pinta el mapa en modo privado con el
    botón del PDF. Un 404 muestra "Enlace no válido" sin más detalles.
  - Ruta `/vehiculos/registro`: los 7 campos obligatorios, vista previa de la foto, validación
    en el cliente (año, tipo y tamaño de la foto) y confirmación con las placas registradas.

- [ ] **Step 1:** Escribir las pruebas: un 404 muestra "Enlace no válido"; una foto de más de 5 MB
  bloquea el envío. Deben fallar.
- [ ] **Step 2:** Implementar.
- [ ] **Step 3:** Ejecutar las pruebas. Esperado: PASS.
- [ ] **Step 4:** Commit `Mi asiento y registro de vehículos`.

### Tarea 20: Panel administrativo

**Files:**
- Create: `src/app/admin/{login,layout,mapa,registros,vehiculos,estadisticas,pulseras,bitacora}/`,
  `src/app/shared/tarjeta-kpi/`
- Test: `layout.component.spec.ts`, `vehiculos.component.spec.ts`

**Interfaces:**
- Produces: rutas bajo `/admin`, cada una con `requierePermiso`:
  - `mapa` (`ver_asientos`): mapa en modo admin y panel lateral con el detalle del asiento
    seleccionado.
  - `registros` (`ver_asistentes`): pestañas General y Especial, búsqueda, paginación y botón
    "Reemitir enlace" (solo con `gestionar_asistentes`).
  - `vehiculos` (`ver_vehiculos`): tarjetas con foto (desde `/api/admin/vehiculos/<id>/foto/`),
    búsqueda con debounce de 300 ms y botones "WhatsApp" (`target=_blank`, `rel=noopener`) y
    "Llamar" (`tel:`).
  - `estadisticas` (`ver_estadisticas`): KPIs, barras por país, estado y municipio con Chart.js,
    gráfica circular de procedencia y tablas de ranking.
  - `pulseras` (`generar_pulseras`): elegir tipo o folios y descargar.
  - `bitacora` (`ver_auditoria`).
  - El layout muestra en el menú solo las secciones permitidas; `/admin` redirige a la primera
    disponible.

- [ ] **Step 1:** Escribir las pruebas:
  - con `permisos = ['ver_vehiculos']` el menú muestra solo "Vehículos";
  - la tarjeta de vehículo genera `href="https://wa.me/528112345678"` y
    `href="tel:+528112345678"`.
  Deben fallar.
- [ ] **Step 2:** Implementar.
- [ ] **Step 3:** Ejecutar las pruebas (PASS) y `npx ng build` (sin errores).
- [ ] **Step 4:** Commit `Panel administrativo`.

### Tarea 21: PWA

**Files:**
- Modify: `frontend/` mediante `npx ng add @angular/pwa`; `ngsw-config.json`;
  `public/manifest.webmanifest`; íconos en `public/icons/`.

**Interfaces:**
- `ngsw-config.json`: solo `assetGroups` del shell de la aplicación; sin `dataGroups` para
  `/api`, para que la API nunca se sirva desde caché.
- Manifest: `name` "Registro del Auditorio", `short_name` "Auditorio",
  `theme_color` y `background_color` `#ffffff`, `display: standalone`.
- Íconos generados con el monograma "A" en `--acento`.

- [ ] **Step 1:** Ejecutar `ng add`, ajustar la configuración y generar los íconos.
- [ ] **Step 2:** Ejecutar `npx ng build`. Esperado: genera `ngsw.json`, y su contenido no
  incluye `/api`.
- [ ] **Step 3:** Commit `Configuración PWA`.

---

## Fase C — Cierre

### Tarea 22: Documentación y verificación integral

**Files:**
- Create: `README.md`, `docs/ROLES.md`
- Modify: `backend/.env.example`

- [ ] **Step 1:** Escribir el README. Debe cubrir:
  - instalación local con SQLite;
  - producción con PostgreSQL (`DATABASE_URL`, `collectstatic`, `DEBUG=False`, SMTP);
  - los comandos `crear_admin`, `demo_cargar` y `demo_borrar`;
  - la ubicación de las credenciales demo;
  - `/api/docs/`.
  `ROLES.md` contiene la matriz de permisos y las reglas de negocio de la spec.
- [ ] **Step 2:** Ejecutar `pytest -q` en el backend y `npx ng test --watch=false` en el frontend.
  Esperado: todo PASS.
- [ ] **Step 3:** Levantar el backend y el frontend (`.claude/launch.json` con las dos
  configuraciones) y comprobar en el navegador:
  - el registro general da P136, el modal funciona y el PDF se descarga;
  - un extranjero se registra sin estado;
  - el registro especial da P1 y el correo aparece en la consola;
  - `/mi-asiento/<token>` muestra solo el propio y un token alterado muestra "Enlace no válido";
  - con `demo_cargar`, cada uno de los tres roles ve solo lo suyo;
  - los botones de WhatsApp y llamada funcionan;
  - las estadísticas, las pulseras y la vista móvil (375 px) se ven bien.
- [ ] **Step 4:** Commit `Documentación y verificación final`.
