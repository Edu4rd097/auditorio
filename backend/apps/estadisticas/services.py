"""Estadisticas del evento: totales, procedencia, ocupacion, tiempo, calidad de datos y vehiculos.

Todo se calcula con consultas agregadas (values/annotate); el numero de consultas no depende
de cuantos registros haya.
"""
from collections import Counter, defaultdict
from datetime import date

from django.db.models import Count, Q
from django.db.models.functions import ExtractHour, TruncDate

from apps.auditorio.models import Asiento
from apps.catalogos.models import ISO_MEXICO
from apps.registros.models import AsistenteGeneral, UsuarioEspecial
from apps.vehiculos.models import Vehiculo

MODELOS = (("general", AsistenteGeneral), ("especial", UsuarioEspecial))

# Lada internacional (E.164) por pais (iso2). Sirve para revisar si el telefono corresponde
# al pais declarado. Los paises que no esten aqui se reportan como "sin referencia".
LADAS = {
    "MX": "52", "US": "1", "CA": "1", "GT": "502", "SV": "503", "HN": "504", "NI": "505",
    "CR": "506", "PA": "507", "CU": "53", "DO": "1", "PR": "1", "CO": "57", "VE": "58",
    "EC": "593", "PE": "51", "BO": "591", "CL": "56", "AR": "54", "UY": "598", "PY": "595",
    "BR": "55", "ES": "34", "FR": "33", "DE": "49", "IT": "39", "PT": "351", "GB": "44",
    "NL": "31", "BE": "32", "CH": "41", "AT": "43", "SE": "46", "NO": "47", "DK": "45",
    "IE": "353", "PL": "48", "RU": "7", "CN": "86", "JP": "81", "KR": "82", "IN": "91",
    "PH": "63", "AU": "61", "NZ": "64", "IL": "972", "ZA": "27", "BZ": "501", "HT": "509",
    "JM": "1",
}


def _conteo(modelo, *campos):
    """Cuenta registros agrupados por los campos dados (una sola consulta)."""
    return modelo.objects.values(*campos).annotate(total=Count("id")).order_by()


def _pct(parte, total):
    return round(parte * 100 / total, 1) if total else 0.0


def _lista(contador, limite=None):
    """Convierte {nombre: total} en filas ordenadas, con porcentaje sobre la suma de la lista."""
    filas = sorted(contador.items(), key=lambda par: (-par[1], par[0]))
    denominador = sum(contador.values())
    resultado = [{"nombre": nombre, "total": total, "porcentaje": _pct(total, denominador)}
                 for nombre, total in filas]
    return resultado[:limite] if limite else resultado


def _por_tipo(campo_nombre, filtro=None):
    """{nombre: {"general": n, "especial": m}} sumando ambos modelos (una consulta por modelo)."""
    tabla = defaultdict(lambda: {"general": 0, "especial": 0})
    for tipo, modelo in MODELOS:
        consulta = _conteo(modelo, campo_nombre)
        if filtro is not None:
            consulta = consulta.filter(**filtro)
        for fila in consulta:
            tabla[fila[campo_nombre]][tipo] += fila["total"]
    return tabla


def _tabla_cruzada(tabla, total_global):
    """Filas ordenadas con general, especial, total, % del grupo y % del total del evento."""
    suma = sum(v["general"] + v["especial"] for v in tabla.values())
    filas = []
    for nombre, v in tabla.items():
        total = v["general"] + v["especial"]
        filas.append({
            "nombre": nombre, "general": v["general"], "especial": v["especial"], "total": total,
            "porcentaje": _pct(total, suma), "porcentaje_evento": _pct(total, total_global),
            "porcentaje_especial": _pct(v["especial"], total),
        })
    return sorted(filas, key=lambda f: (-f["total"], f["nombre"]))


def _ocupacion():
    """Ocupacion por fila y bloque desde una sola consulta sobre los asientos."""
    ocupado = Q(asistentegeneral__isnull=False) | Q(usuarioespecial__isnull=False)
    celdas = list(
        Asiento.objects.values("fila", "bloque", "tipo")
        .annotate(total=Count("id"), ocupados=Count("id", filter=ocupado))
        .order_by("fila", "bloque")
    )
    por_bloque = defaultdict(lambda: {"ocupados": 0, "total": 0})
    por_fila = {}
    por_zona = defaultdict(lambda: {"ocupados": 0, "total": 0})
    for c in celdas:
        for destino in (por_bloque[c["bloque"]], por_zona[c["tipo"]]):
            destino["ocupados"] += c["ocupados"]
            destino["total"] += c["total"]
        f = por_fila.setdefault(c["fila"], {"fila": c["fila"], "tipo": c["tipo"], "ocupados": 0, "total": 0})
        f["ocupados"] += c["ocupados"]
        f["total"] += c["total"]

    def completar(fila):
        fila["libres"] = fila["total"] - fila["ocupados"]
        fila["porcentaje"] = _pct(fila["ocupados"], fila["total"])
        return fila

    return {
        "por_bloque": [completar({"bloque": b, **v}) for b, v in sorted(por_bloque.items())],
        "por_fila": [completar(por_fila[k]) for k in sorted(por_fila)],
        "por_zona": [completar({"zona": z, **v}) for z, v in sorted(por_zona.items())],
        "mapa_calor": [completar({"fila": c["fila"], "bloque": c["bloque"], "ocupados": c["ocupados"],
                                  "total": c["total"]}) for c in celdas],
    }


def _en_el_tiempo():
    por_dia = defaultdict(lambda: {"general": 0, "especial": 0})
    por_hora = {h: {"general": 0, "especial": 0} for h in range(24)}
    for tipo, modelo in MODELOS:
        for fila in modelo.objects.annotate(dia=TruncDate("creado")).values("dia") \
                .annotate(total=Count("id")).order_by():
            por_dia[fila["dia"]][tipo] += fila["total"]
        for fila in modelo.objects.annotate(hora=ExtractHour("creado")).values("hora") \
                .annotate(total=Count("id")).order_by():
            por_hora[fila["hora"]][tipo] += fila["total"]
    dias = [{"fecha": d.isoformat() if isinstance(d, date) else str(d), **v,
             "total": v["general"] + v["especial"]} for d, v in sorted(por_dia.items())]
    horas = [{"hora": h, **v, "total": v["general"] + v["especial"]} for h, v in por_hora.items()]
    return {"por_dia": dias, "por_hora": horas}


def _calidad_telefonos():
    """Compara la lada del telefono con la que corresponde al pais declarado."""
    detalle = defaultdict(lambda: {"total": 0, "coinciden": 0})
    nombres = {}
    for _tipo, modelo in MODELOS:
        for fila in modelo.objects.values("telefono", "pais__iso2", "pais__nombre"):
            iso = fila["pais__iso2"]
            nombres[iso] = fila["pais__nombre"]
            d = detalle[iso]
            d["total"] += 1
            lada = LADAS.get(iso)
            if lada and (fila["telefono"] or "").startswith("+" + lada):
                d["coinciden"] += 1
    filas, coinciden, no_coinciden, sin_referencia = [], 0, 0, 0
    for iso, d in detalle.items():
        lada = LADAS.get(iso)
        if lada:
            coinciden += d["coinciden"]
            no_coinciden += d["total"] - d["coinciden"]
        else:
            sin_referencia += d["total"]
        filas.append({
            "pais": nombres[iso], "lada": "+" + lada if lada else None, "total": d["total"],
            "coinciden": d["coinciden"] if lada else None,
            "no_coinciden": d["total"] - d["coinciden"] if lada else None,
            "porcentaje_coinciden": _pct(d["coinciden"], d["total"]) if lada else None,
        })
    filas.sort(key=lambda f: (-(f["no_coinciden"] or 0), -f["total"], f["pais"]))
    revisados = coinciden + no_coinciden
    return {"coinciden": coinciden, "no_coinciden": no_coinciden, "sin_referencia": sin_referencia,
            "porcentaje_coinciden": _pct(coinciden, revisados), "detalle": filas}


def _vehiculos(registrados):
    por_marca = Counter()
    por_modelo = Counter()
    por_anio = Counter()
    for fila in _conteo(Vehiculo, "marca", "modelo", "anio"):
        por_marca[fila["marca"]] += fila["total"]
        por_modelo[f'{fila["marca"]} {fila["modelo"]}'] += fila["total"]
        por_anio[fila["anio"]] += fila["total"]
    total = sum(por_marca.values())
    anio_actual = date.today().year
    edad = sum((anio_actual - a) * n for a, n in por_anio.items()) / total if total else 0
    return {
        "total": total,
        "por_cada_100": round(total * 100 / registrados, 1) if registrados else 0.0,
        "antiguedad_promedio": round(edad, 1),
        "por_marca": _lista(por_marca),
        "top_modelos": _lista(por_modelo, 10),
        "por_anio": [{"anio": a, "total": n} for a, n in sorted(por_anio.items())],
    }


def estadisticas(incluir_vehiculos):
    generales = AsistenteGeneral.objects.count()
    especiales = UsuarioEspecial.objects.count()
    registrados = generales + especiales
    ocupacion = _ocupacion()
    capacidad = sum(z["total"] for z in ocupacion["por_zona"])
    zonas = {z["zona"]: z for z in ocupacion["por_zona"]}

    paises = _por_tipo("pais__nombre")
    estados = _por_tipo("estado__nombre", {"estado__isnull": False})
    mexico = _por_tipo("pais__iso2", {"pais__iso2": ISO_MEXICO}).get(ISO_MEXICO, {"general": 0, "especial": 0})
    de_mexico = mexico["general"] + mexico["especial"]

    por_pais_tipo = _tabla_cruzada(paises, registrados)
    por_estado_tipo = _tabla_cruzada(estados, registrados)

    totales = {
        "registrados": registrados,
        "especiales": especiales,
        "generales": generales,
        "ocupados": registrados,
        "disponibles": capacidad - registrados,
        "capacidad": capacidad,
        "capacidad_general": zonas.get(Asiento.Tipo.GENERAL, {}).get("total", 0),
        "capacidad_especial": zonas.get(Asiento.Tipo.ESPECIAL, {}).get("total", 0),
        "porcentaje_ocupacion": _pct(registrados, capacidad),
        "de_mexico": de_mexico,
        "de_otros_paises": registrados - de_mexico,
        "paises_distintos": len(paises),
        "estados_distintos": len(estados),
    }
    datos = {
        "totales": totales,
        "por_pais": [{"nombre": f["nombre"], "total": f["total"], "porcentaje": f["porcentaje"]}
                     for f in por_pais_tipo],
        "por_estado": [{"nombre": f["nombre"], "total": f["total"], "porcentaje": f["porcentaje"]}
                       for f in por_estado_tipo],
        "por_pais_tipo": por_pais_tipo,
        "por_estado_tipo": por_estado_tipo,
        "ocupacion": ocupacion,
        "tiempo": _en_el_tiempo(),
        "calidad_telefonos": _calidad_telefonos(),
    }
    if incluir_vehiculos:
        vehiculos = _vehiculos(registrados)
        totales["vehiculos"] = vehiculos["total"]
        datos["vehiculos"] = vehiculos
    return datos
