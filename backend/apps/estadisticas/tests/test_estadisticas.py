import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext

from apps.catalogos.models import Pais

URL = "/api/admin/estadisticas/"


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
    assert d["por_pais"] == [] and d["por_estado"] == [] and d["por_municipio"] == []
    assert d["totales"]["registrados"] == 0
    assert d["totales"]["disponibles"] == 1125


def test_porcentajes_suman_100(api_como, general_factory, especial_factory):
    otros = list(Pais.objects.exclude(iso2="MX").order_by("iso2")[:2])
    for _ in range(3):
        general_factory()
    for pais in otros:
        general_factory(pais=pais, estado=None, municipio=None)
    especial_factory(pais=otros[0])
    d = api_como("asientos").get(URL).json()
    assert len(d["por_pais"]) == 3
    assert abs(sum(f["porcentaje"] for f in d["por_pais"]) - 100) <= 0.2
    assert abs(sum(f["porcentaje"] for f in d["por_estado"]) - 100) <= 0.2
    assert d["por_pais"][0]["total"] == 3
    totales = [f["total"] for f in d["por_pais"]]
    assert totales == sorted(totales, reverse=True)


def test_especiales_por_pais_y_estado_no_municipio(api_como, general_factory, especial_factory):
    from apps.catalogos.models import Estado
    pais = Pais.objects.get(iso2="MX")
    estado = Estado.objects.filter(pais=pais).order_by("nombre").first()
    general_factory()
    especial_factory(pais=pais, estado=estado)
    d = api_como("asientos").get(URL).json()
    assert sum(f["total"] for f in d["por_pais"]) == 2
    assert sum(f["total"] for f in d["por_estado"]) == 2
    assert sum(f["total"] for f in d["por_municipio"]) == 1
    assert ", " in d["por_municipio"][0]["nombre"]


def test_municipio_limitado_a_50(api_como):
    from apps.estadisticas import services
    resultado = services._lista({f"M{i:03d}, E": 1 for i in range(80)}, services.LIMITE_MUNICIPIOS)
    assert len(resultado) == 50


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
    assert len(diez) <= 14  # medido: 14 (sesion, permisos, 8 de agregacion, auditoria)
