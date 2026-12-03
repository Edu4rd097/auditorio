# Roles, permisos y reglas de negocio

## Roles

Los roles son grupos de Django creados por una migración de datos. Los nombres exactos son:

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
| ver_asientos | sí | no | sí |
| ver_asistentes | sí | no | sí |
| gestionar_asistentes | sí | no | no |
| ver_vehiculos | sí | sí | no |
| ver_estadisticas | sí | no | sí |
| generar_pulseras | sí | no | no |
| ver_auditoria | sí | no | no |

## Qué ve cada rol en el panel

El menú y las rutas de Angular se ajustan según la respuesta de `auth/yo/`; es solo comodidad
visual, la seguridad real la aplica el backend (403 sin el permiso).

- Administrador General: mapa completo, registros (con reemisión de enlace), vehículos,
  estadísticas (incluido el total de vehículos), pulseras y bitácora.
- Administrador de Vehículos: únicamente vehículos (búsqueda por propietario o placas, foto,
  botones de WhatsApp y llamada).
- Administrador de Asientos y Estadísticas: mapa completo, registros de asistentes (solo
  consulta) y estadísticas de asistentes. El total de vehículos no se incluye.

## Reglas de negocio

### Asientos

- 1,125 asientos fijos, P1 a P1125: 25 filas de bloques, 5 bloques (A a E) y 9 sillas por bloque.
  La numeración avanza por fila desde el escenario y, dentro de cada fila, de izquierda a derecha
  (bloques A a E). Fila 1 = P1 a P45.
- P1 a P135 (filas 1 a 3): tipo ESPECIAL. P136 a P1125 (filas 4 a 25): tipo GENERAL.
- Asignación automática y secuencial: el sistema entrega el primer asiento libre del rango del tipo
  (los generales desde P136, los especiales desde P1). El usuario no puede elegir ni cambiar su
  asiento. Ante un registro simultáneo se reintenta con el siguiente libre (hasta 5 intentos).
  Sin lugares libres en el rango, la respuesta es 409 "Cupo lleno".
- Los asientos no se crean ni editan desde la API.

### Procedencia

- País México: estado obligatorio y debe pertenecer a México. Otro país: sin estado (si llega, se
  rechaza). Aplica igual a asistentes generales y usuarios especiales.
- Teléfono obligatorio en ambos registros; se normaliza a formato E.164 (máximo 15 dígitos con la
  lada del país). 10 dígitos sin lada = México; con `+` o `00` al inicio lleva la lada de cualquier país.
  Solo lo ven los administradores con permiso; las respuestas públicas no lo incluyen.

### Duplicados (respuesta 409)

- Asistente general: misma persona y procedencia. La clave única es nombre completo + país + estado,
  en minúsculas, sin acentos y con espacios colapsados.
- Usuario especial: correo repetido (normalizado en minúsculas).
- Vehículo: placas repetidas. Se normalizan (mayúsculas, sin espacios ni guiones), por lo que
  "abc-123" y "ABC 123" son la misma.

Estas reglas además están protegidas con restricciones UNIQUE en la base de datos.

### Vehículos

Todos los campos son obligatorios. Año entre 1950 y el año actual + 1. Teléfono de 10 dígitos
(México) o con la lada de cualquier país (`+` o `00`; de 7 a 15 dígitos en total, norma E.164). Foto JPEG, PNG o WebP de
máximo 5 MB; el tipo se verifica abriendo la imagen, no por la extensión, y se guarda con nombre
aleatorio. Las fotos solo se entregan por el endpoint protegido (permiso `ver_vehiculos`).

### Privacidad del mapa y de los enlaces privados

- El plano público (`auditorio/plano/`) contiene solo la geometría y el tipo de cada asiento; nunca
  nombres ni ocupación.
- Cada registro recibe un folio legible no secuencial (por ejemplo `G-7K3QF2`; G general, E
  especial) y un token aleatorio de 32 bytes. El token se muestra una sola vez (respuesta del
  registro, PDF como QR y URL, y correo para especiales). En la base de datos solo se guarda su
  hash sha256.
- `mi-asiento/<token>/` devuelve únicamente el asiento, nombre, folio y tipo de ese token, sin IDs
  internos. Un token inexistente o alterado responde 404 sin detalles. Los endpoints de registro, de
  login y de `mi-asiento` tienen límite de peticiones por IP.
- Las respuestas administrativas llevan `Cache-Control: no-store`.

### Reemisión de enlace

Si un asistente pierde su enlace, un usuario con `gestionar_asistentes` lo reemite
(`admin/registros/<general|especial>/<id>/reemitir-enlace/`). Se genera un token nuevo, el anterior
deja de funcionar y la acción queda en la bitácora. La recuperación no la hace el propio usuario.

### Correo del usuario especial

Si el envío falla, el registro no se revierte; el fallo se anota en la bitácora (`correo_fallido`).

### Bitácora (auditoría)

Acciones registradas (usuario, acción, objeto, IP, detalle y fecha):

- `login`, `login_fallido` y `logout`.
- `consulta_asientos`, `consulta_registros`, `consulta_vehiculos` y `consulta_estadisticas`.
- `reemitir_enlace`.
- `generar_pulseras`.
- `correo_fallido`.
- `demo_cargar` y `demo_borrar`.

La bitácora solo la consulta quien tenga `ver_auditoria` (Administrador General). Los registros
públicos guardan su fecha de creación y el asiento asignado.
