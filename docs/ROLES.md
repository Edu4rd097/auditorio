# Roles, permisos y reglas de negocio

## Roles

Los roles son grupos de Django creados por una migracion de datos. Los nombres exactos son:

| Clave en `crear_admin --rol` | Nombre del grupo |
|---|---|
| `general` | Administrador General |
| `vehiculos` | Administrador de Vehículos |
| `asientos` | Administrador de Asientos y Estadísticas |

## Permisos

Siete permisos personalizados en la app `cuentas`: `ver_asientos`, `ver_asistentes`,
`gestionar_asistentes`, `ver_vehiculos`, `ver_estadisticas`, `generar_pulseras`, `ver_auditoria`.
El backend los exige en cada endpoint (clase `requiere(...)` en `apps/cuentas/permisos.py`).

| Permiso | Administrador General | Administrador de Vehículos | Administrador de Asientos y Estadísticas |
|---|---|---|---|
| ver_asientos | si | no | si |
| ver_asistentes | si | no | si |
| gestionar_asistentes | si | no | no |
| ver_vehiculos | si | si | no |
| ver_estadisticas | si | no | si |
| generar_pulseras | si | no | no |
| ver_auditoria | si | no | no |

## Que ve cada rol en el panel

El menu y las rutas de Angular se ajustan segun la respuesta de `auth/yo/`; es solo comodidad
visual, la seguridad real la aplica el backend (403 sin el permiso).

- Administrador General: mapa completo, registros (con reemision de enlace), vehiculos,
  estadisticas (incluido el total de vehiculos), pulseras y bitacora.
- Administrador de Vehículos: unicamente vehiculos (busqueda por propietario o placas, foto,
  botones de WhatsApp y llamada).
- Administrador de Asientos y Estadísticas: mapa completo, registros de asistentes (solo
  consulta) y estadisticas de asistentes. El total de vehiculos no se incluye.

## Reglas de negocio

### Asientos

- 1,125 asientos fijos, P1 a P1125: 25 filas de bloques, 5 bloques (A a E) y 9 sillas por bloque.
  La numeracion avanza por fila desde el escenario y, dentro de cada fila, de izquierda a derecha
  (bloques A a E). Fila 1 = P1 a P45.
- P1 a P135 (filas 1 a 3): tipo ESPECIAL. P136 a P1125 (filas 4 a 25): tipo GENERAL.
- Asignacion automatica y secuencial: el sistema entrega el primer asiento libre del rango del tipo
  (los generales desde P136, los especiales desde P1). El usuario no puede elegir ni cambiar su
  asiento. Ante un registro simultaneo se reintenta con el siguiente libre (hasta 5 intentos).
  Sin lugares libres en el rango, la respuesta es 409 "Cupo lleno".
- Los asientos no se crean ni editan desde la API.

### Procedencia

- Asistente general con pais Mexico: estado y municipio obligatorios, y el municipio debe pertenecer
  al estado. Otro pais: estado y municipio deben venir vacios (si llegan, se rechazan).
- Usuario especial con pais Mexico: estado obligatorio. Otro pais: sin estado.

### Duplicados (respuesta 409)

- Asistente general: misma persona y procedencia. La clave unica es nombre completo + pais + estado
  + municipio, en minusculas, sin acentos y con espacios colapsados.
- Usuario especial: correo repetido (normalizado en minusculas).
- Vehiculo: placas repetidas. Se normalizan (mayusculas, sin espacios ni guiones), por lo que
  "abc-123" y "ABC 123" son la misma.

Estas reglas ademas estan protegidas con restricciones UNIQUE en la base de datos.

### Vehiculos

Todos los campos son obligatorios. Anio entre 1950 y el anio actual + 1. Telefono de 10 digitos
(Mexico) o formato internacional E.164 (`+` y de 8 a 15 digitos). Foto JPEG, PNG o WebP de
maximo 5 MB; el tipo se verifica abriendo la imagen, no por la extension, y se guarda con nombre
aleatorio. Las fotos solo se entregan por el endpoint protegido (permiso `ver_vehiculos`).

### Privacidad del mapa y de los enlaces privados

- El plano publico (`auditorio/plano/`) contiene solo la geometria y el tipo de cada asiento; nunca
  nombres ni ocupacion.
- Cada registro recibe un folio legible no secuencial (por ejemplo `G-7K3QF2`; G general, E
  especial) y un token aleatorio de 32 bytes. El token se muestra una sola vez (respuesta del
  registro, PDF como QR y URL, y correo para especiales). En la base de datos solo se guarda su
  hash sha256.
- `mi-asiento/<token>/` devuelve unicamente el asiento, nombre, folio y tipo de ese token, sin IDs
  internos. Un token inexistente o alterado responde 404 sin detalles. Los endpoints de registro, de
  login y de `mi-asiento` tienen limite de peticiones por IP.
- Las respuestas administrativas llevan `Cache-Control: no-store`.

### Reemision de enlace

Si un asistente pierde su enlace, un usuario con `gestionar_asistentes` lo reemite
(`admin/registros/<general|especial>/<id>/reemitir-enlace/`). Se genera un token nuevo, el anterior
deja de funcionar y la accion queda en la bitacora. La recuperacion no la hace el propio usuario.

### Correo del usuario especial

Si el envio falla, el registro no se revierte; el fallo se anota en la bitacora (`correo_fallido`).

### Bitacora (auditoria)

Acciones registradas (usuario, accion, objeto, IP, detalle y fecha):

- `login`, `login_fallido` y `logout`.
- `consulta_asientos`, `consulta_registros`, `consulta_vehiculos` y `consulta_estadisticas`.
- `reemitir_enlace`.
- `generar_pulseras`.
- `correo_fallido`.
- `demo_cargar` y `demo_borrar`.

La bitacora solo la consulta quien tenga `ver_auditoria` (Administrador General). Los registros
publicos guardan su fecha de creacion y el asiento asignado.
