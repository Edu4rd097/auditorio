"""Relación entre asistentes y vehículos por teléfono.

Ambos guardan el teléfono normalizado en E.164, así que se relacionan sin duplicar datos:
no hay llave foránea ni copias; se consulta al momento. Las placas son únicas, por lo que
un vehículo aparece una sola vez aunque el mismo teléfono esté en más de un registro.
"""
from collections import defaultdict


def puede(usuario, codename):
    return bool(usuario and usuario.is_authenticated and usuario.has_perm(f"cuentas.{codename}"))


def vehiculos_por_telefono(telefonos):
    """{telefono: [ {id, placas, marca, modelo, anio}, ... ]} en una sola consulta."""
    from apps.vehiculos.models import Vehiculo

    telefonos = {t for t in telefonos if t}
    resultado = defaultdict(list)
    if not telefonos:
        return resultado
    consulta = (Vehiculo.objects.filter(telefono__in=telefonos)
                .order_by("placas").values("id", "placas", "marca", "modelo", "anio", "telefono"))
    for v in consulta:
        resultado[v.pop("telefono")].append(v)
    return resultado


def asistentes_por_telefono(telefonos):
    """{telefono: [ {nombre_completo, folio, tipo, asiento, asiento_numero}, ... ]} sin repetir folios."""
    from .models import AsistenteGeneral, UsuarioEspecial

    telefonos = {t for t in telefonos if t}
    resultado = defaultdict(list)
    if not telefonos:
        return resultado
    for modelo in (UsuarioEspecial, AsistenteGeneral):
        for r in modelo.objects.filter(telefono__in=telefonos).select_related("asiento"):
            resultado[r.telefono].append({
                "nombre_completo": r.nombre_completo, "folio": r.folio, "tipo": r.TIPO,
                "asiento": r.asiento.etiqueta, "asiento_numero": r.asiento.numero,
            })
    for lista in resultado.values():
        lista.sort(key=lambda x: x["asiento_numero"])
    return resultado
