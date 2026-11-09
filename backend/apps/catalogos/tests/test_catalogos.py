from apps.catalogos.models import Estado, Municipio, Pais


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
