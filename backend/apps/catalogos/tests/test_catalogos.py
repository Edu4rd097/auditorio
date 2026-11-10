from apps.catalogos.models import Estado, Pais


def test_catalogo_mexico(db):
    mx = Pais.objects.get(iso2="MX")
    assert Estado.objects.filter(pais=mx).count() == 32


def test_endpoint_paises_mexico_primero(client, db):
    assert client.get("/api/catalogos/paises/").json()[0]["iso2"] == "MX"


def test_endpoint_municipios_ya_no_existe(client, db):
    nl = Estado.objects.get(nombre="Nuevo León")
    assert client.get(f"/api/catalogos/estados/{nl.id}/municipios/").status_code == 404
