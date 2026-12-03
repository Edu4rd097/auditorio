import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext

from apps.catalogos.models import Pais

URL = "/api/admin/estadisticas/"
# Sesion, permisos, auditoria y las agregaciones (conteos, procedencia por tipo, ocupacion,
# tiempo, telefonos y vehiculos). No crece con el numero de registros.
LIMITE_CONSULTAS = 21  # medido con el rol general (incluye vehiculos)


def test_totales_coinciden(api_como, general_factory, especial_factory):
    for _ in range(3):
        general_factory()
    especial_factory()
    r = api_como("asientos").get(URL)
    t = r.json()["totales"]
    assert (t["generales"], t["especiales"], t["registrados"], t["ocupados"], t["disponibles"]) == (3, 1, 4, 4, 1121)
    assert "vehiculos" not in t
    assert r["Cache-Control"] == "no-store"


def test_general_ve_vehiculos(api_como, vehiculo_factory):
    vehiculo_factory()
    assert api_como("general").get(URL).json()["totales"]["vehiculos"] == 1


def test_admin_vehiculos_sin_estadisticas(api_como):
    assert api_como("vehiculos").get(URL).status_code == 403


def test_requiere_sesion(client):
    assert client.get(URL).status_code in (401, 403)


def test_base_vacia(api_como):
    d = api_como("asientos").get(URL).json()
    assert d["por_pais"] == [] and d["por_estado"] == []
    assert "por_municipio" not in d
    assert d["totales"]["registrados"] == 0
    assert d["totales"]["disponibles"] == 1125


def test_porcentajes_suman_100(api_como, general_factory, especial_factory):
    otros = list(Pais.objects.exclude(iso2="MX").order_by("iso2")[:2])
    for _ in range(3):
        general_factory()
    for pais in otros:
        general_factory(pais=pais, estado=None)
    especial_factory(pais=otros[0])
    d = api_como("asientos").get(URL).json()
    assert len(d["por_pais"]) == 3
    assert abs(sum(f["porcentaje"] for f in d["por_pais"]) - 100) <= 0.2
    assert abs(sum(f["porcentaje"] for f in d["por_estado"]) - 100) <= 0.2
    assert d["por_pais"][0]["total"] == 3
    totales = [f["total"] for f in d["por_pais"]]
    assert totales == sorted(totales, reverse=True)


def test_especiales_cuentan_en_pais_y_estado(api_como, general_factory, especial_factory):
    from apps.catalogos.models import Estado
    pais = Pais.objects.get(iso2="MX")
    estado = Estado.objects.filter(pais=pais).order_by("nombre").first()
    general_factory()
    especial_factory(pais=pais, estado=estado)
    d = api_como("asientos").get(URL).json()
    assert sum(f["total"] for f in d["por_pais"]) == 2
    assert sum(f["total"] for f in d["por_estado"]) == 2
    assert set(d) == {"totales", "por_pais", "por_estado", "por_pais_tipo", "por_estado_tipo",
                      "ocupacion", "tiempo", "calidad_telefonos"}


def test_consulta_se_audita(api_como):
    from apps.auditoria.models import RegistroAuditoria
    api_como("asientos").get(URL)
    assert RegistroAuditoria.objects.filter(accion="consulta_estadisticas").count() == 1


def test_consultas_constantes(api_como, general_factory):
    cliente = api_como("general")
    general_factory()
    with CaptureQueriesContext(connection) as uno:
        cliente.get(URL)
    for _ in range(9):
        general_factory()
    with CaptureQueriesContext(connection) as diez:
        cliente.get(URL)
    assert len(uno) == len(diez)
    assert len(diez) <= LIMITE_CONSULTAS


def test_tablas_cruzadas_por_pais_y_estado(api_como, general_factory, especial_factory):
    from apps.catalogos.models import Estado
    mx = Pais.objects.get(iso2="MX")
    otro = Pais.objects.exclude(iso2="MX").order_by("iso2").first()
    nl = Estado.objects.get(pais=mx, nombre="Nuevo León")
    for _ in range(3):
        general_factory()
    especial_factory(pais=mx, estado=nl)
    general_factory(pais=otro, estado=None)
    d = api_como("asientos").get(URL).json()
    fila_mx = next(f for f in d["por_pais_tipo"] if f["nombre"] == "México")
    assert (fila_mx["general"], fila_mx["especial"], fila_mx["total"]) == (3, 1, 4)
    assert fila_mx["porcentaje_evento"] == 80.0 and fila_mx["porcentaje_especial"] == 25.0
    fila_nl = d["por_estado_tipo"][0]
    assert fila_nl["nombre"] == "Nuevo León" and fila_nl["total"] == 4 and fila_nl["porcentaje"] == 100.0
    t = d["totales"]
    assert (t["de_mexico"], t["de_otros_paises"], t["paises_distintos"], t["estados_distintos"]) == (4, 1, 2, 1)
    assert t["capacidad"] == 1125 and t["capacidad_especial"] == 135 and t["capacidad_general"] == 990


def test_ocupacion_por_bloque_fila_y_mapa_de_calor(api_como, general_factory, especial_factory):
    general_factory()
    especial_factory()
    o = api_como("asientos").get(URL).json()["ocupacion"]
    assert len(o["por_bloque"]) == 5 and len(o["por_fila"]) == 25 and len(o["mapa_calor"]) == 125
    assert sum(b["ocupados"] for b in o["por_bloque"]) == 2
    assert sum(c["total"] for c in o["mapa_calor"]) == 1125
    zonas = {z["zona"]: z for z in o["por_zona"]}
    assert zonas["ESPECIAL"]["total"] == 135 and zonas["ESPECIAL"]["ocupados"] == 1
    fila1 = o["por_fila"][0]
    assert fila1["fila"] == 1 and fila1["tipo"] == "ESPECIAL" and fila1["libres"] == fila1["total"] - fila1["ocupados"]


def test_registros_en_el_tiempo(api_como, general_factory, especial_factory):
    general_factory()
    especial_factory()
    t = api_como("asientos").get(URL).json()["tiempo"]
    assert len(t["por_hora"]) == 24
    assert sum(h["total"] for h in t["por_hora"]) == 2
    assert sum(d["total"] for d in t["por_dia"]) == 2
    assert t["por_dia"][0]["general"] == 1 and t["por_dia"][0]["especial"] == 1


def test_calidad_de_telefonos_compara_lada_con_pais(api_como, general_factory):
    us = Pais.objects.get(iso2="US")
    general_factory()  # Mexico con +52
    general_factory(pais=us, estado=None)  # telefono +52: no coincide
    general_factory(pais=us, estado=None, telefono="+15551234567")
    c = api_como("asientos").get(URL).json()["calidad_telefonos"]
    assert (c["coinciden"], c["no_coinciden"], c["sin_referencia"]) == (2, 1, 0)
    assert c["detalle"][0]["pais"] == us.nombre and c["detalle"][0]["no_coinciden"] == 1
    assert c["detalle"][0]["lada"] == "+1"


def test_vehiculos_cruzados_solo_con_permiso(api_como, vehiculo_factory, general_factory):
    general_factory()
    vehiculo_factory(marca="Nissan", modelo="Versa", anio=2020)
    vehiculo_factory(marca="Nissan", modelo="Sentra", anio=2022)
    d = api_como("general").get(URL).json()
    v = d["vehiculos"]
    assert v["total"] == 2 and v["por_marca"][0] == {"nombre": "Nissan", "total": 2, "porcentaje": 100.0}
    assert len(v["top_modelos"]) == 2 and [a["anio"] for a in v["por_anio"]] == [2020, 2022]
    assert v["por_cada_100"] == 200.0 and v["antiguedad_promedio"] > 0
    assert "vehiculos" not in api_como("asientos").get(URL).json()
