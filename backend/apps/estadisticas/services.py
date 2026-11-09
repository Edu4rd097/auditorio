from collections import Counter

from django.db.models import Count

from apps.auditorio.models import Asiento
from apps.registros.models import AsistenteGeneral, UsuarioEspecial
from apps.vehiculos.models import Vehiculo

LIMITE_MUNICIPIOS = 50


def _conteo(modelo, *campos):
    """Cuenta registros agrupados por los campos dados (una sola consulta)."""
    return modelo.objects.values(*campos).annotate(total=Count("id")).order_by()


def _lista(contador, limite=None):
    """Convierte {nombre: total} en filas ordenadas, con porcentaje sobre la suma de la lista."""
    filas = sorted(contador.items(), key=lambda par: (-par[1], par[0]))
    denominador = sum(contador.values())
    resultado = [
        {"nombre": nombre, "total": total,
         "porcentaje": round(total * 100 / denominador, 1) if denominador else 0.0}
        for nombre, total in filas
    ]
    return resultado[:limite] if limite else resultado


def por_pais():
    contador = Counter()
    for modelo in (AsistenteGeneral, UsuarioEspecial):
        for fila in _conteo(modelo, "pais__nombre"):
            contador[fila["pais__nombre"]] += fila["total"]
    return _lista(contador)


def por_estado():
    contador = Counter()
    for modelo in (AsistenteGeneral, UsuarioEspecial):
        consulta = _conteo(modelo, "estado__nombre").filter(estado__isnull=False)
        for fila in consulta:
            contador[fila["estado__nombre"]] += fila["total"]
    return _lista(contador)


def por_municipio():
    contador = Counter()
    consulta = _conteo(AsistenteGeneral, "municipio__nombre", "estado__nombre").filter(municipio__isnull=False)
    for fila in consulta:
        contador[f'{fila["municipio__nombre"]}, {fila["estado__nombre"]}'] += fila["total"]
    return _lista(contador, LIMITE_MUNICIPIOS)


def totales(incluir_vehiculos):
    generales = AsistenteGeneral.objects.count()
    especiales = UsuarioEspecial.objects.count()
    registrados = generales + especiales
    datos = {
        "registrados": registrados,
        "especiales": especiales,
        "generales": generales,
        "ocupados": registrados,
        "disponibles": Asiento.objects.count() - registrados,
    }
    if incluir_vehiculos:
        datos["vehiculos"] = Vehiculo.objects.count()
    return datos


def estadisticas(incluir_vehiculos):
    return {
        "totales": totales(incluir_vehiculos),
        "por_pais": por_pais(),
        "por_estado": por_estado(),
        "por_municipio": por_municipio(),
    }
