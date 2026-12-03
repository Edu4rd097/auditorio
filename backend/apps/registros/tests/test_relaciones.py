"""Relación asistente-vehículo por teléfono, respetando permisos y sin duplicar."""
from django.db import connection
from django.test.utils import CaptureQueriesContext

URL_G = "/api/admin/registros/generales/"
URL_E = "/api/admin/registros/especiales/"
URL_V = "/api/admin/vehiculos/"
URL_A = "/api/admin/asientos/"


def test_registro_muestra_su_vehiculo_y_numero_de_asiento(api_como, general_factory, vehiculo_factory):
    g, _ = general_factory()
    vehiculo_factory(telefono=g.telefono, placas="ABC1234", marca="Nissan", modelo="Versa")
    vehiculo_factory(telefono="+529999999999", placas="ZZZ9999")
    fila = api_como("general").get(URL_G).json()["results"][0]
    assert fila["asiento_numero"] == g.asiento.numero
    assert [v["placas"] for v in fila["vehiculos"]] == ["ABC1234"]
    assert fila["vehiculos"][0]["marca"] == "Nissan"


def test_sin_vehiculo_lista_vacia(api_como, especial_factory):
    especial_factory()
    fila = api_como("general").get(URL_E).json()["results"][0]
    assert fila["vehiculos"] == []


def test_rol_sin_permiso_de_vehiculos_no_ve_vehiculos(api_como, general_factory, vehiculo_factory):
    g, _ = general_factory()
    vehiculo_factory(telefono=g.telefono)
    fila = api_como("asientos").get(URL_G).json()["results"][0]
    assert fila["vehiculos"] is None
    asiento = next(a for a in api_como("asientos").get(URL_A).json() if a["ocupado"])
    assert asiento["registro"]["vehiculos"] is None


def test_mapa_incluye_vehiculos_del_asistente(api_como, general_factory, vehiculo_factory):
    g, _ = general_factory()
    vehiculo_factory(telefono=g.telefono, placas="MAP0001")
    asiento = next(a for a in api_como("general").get(URL_A).json() if a["numero"] == g.asiento.numero)
    assert [v["placas"] for v in asiento["registro"]["vehiculos"]] == ["MAP0001"]


def test_vehiculo_muestra_asiento_del_dueno_sin_duplicar(api_como, general_factory, especial_factory,
                                                        vehiculo_factory):
    g, _ = general_factory()
    e, _ = especial_factory(telefono=g.telefono)
    vehiculo_factory(telefono=g.telefono, placas="DUP0001")
    vehiculo_factory(telefono=g.telefono, placas="DUP0002")
    resultados = api_como("general").get(URL_V).json()["resultados"]
    assert len(resultados) == 2  # cada placa una sola vez
    for v in resultados:
        folios = [a["folio"] for a in v["asistentes"]]
        assert sorted(folios) == sorted([g.folio, e.folio])
        assert len(folios) == len(set(folios))
        assert all("asiento_numero" in a for a in v["asistentes"])


def test_rol_vehiculos_no_ve_asistentes(api_como, general_factory, vehiculo_factory):
    g, _ = general_factory()
    vehiculo_factory(telefono=g.telefono)
    v = api_como("vehiculos").get(URL_V).json()["resultados"][0]
    assert v["asistentes"] is None


def test_relacion_no_crece_en_consultas(api_como, general_factory, vehiculo_factory):
    cliente = api_como("general")
    cliente.get(URL_G)

    def contar():
        with CaptureQueriesContext(connection) as ctx:
            assert cliente.get(URL_G).status_code == 200
        return len(ctx)

    general_factory()
    base = contar()
    for _ in range(3):
        g, _ = general_factory()
        vehiculo_factory(telefono=g.telefono)
    assert contar() == base
