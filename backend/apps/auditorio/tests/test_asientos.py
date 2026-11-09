import pytest

from apps.auditorio.models import Asiento


@pytest.mark.parametrize("n,fila,bloque,pos,tipo", [
    (1, 1, "A", 1, "ESPECIAL"), (45, 1, "E", 9, "ESPECIAL"), (46, 2, "A", 1, "ESPECIAL"),
    (135, 3, "E", 9, "ESPECIAL"), (136, 4, "A", 1, "GENERAL"), (1125, 25, "E", 9, "GENERAL")])
def test_numeracion(db, n, fila, bloque, pos, tipo):
    a = Asiento.objects.get(numero=n)
    assert (a.etiqueta, a.fila, a.bloque, a.posicion, a.tipo) == (f"P{n}", fila, bloque, pos, tipo)


def test_total(db):
    assert Asiento.objects.count() == 1125


def test_plano_sin_ocupacion(client, db):
    respuesta = client.get("/api/auditorio/plano/")
    cuerpo = respuesta.content.decode()
    for prohibido in ("ocupado", "nombre", "folio", "registro"):
        assert prohibido not in cuerpo
    assert respuesta["Cache-Control"] == "public, max-age=3600"
    datos = respuesta.json()
    assert datos["bloques"] == ["A", "B", "C", "D", "E"]
    assert datos["filas"] == 25 and datos["sillas_por_bloque"] == 9
    assert len(datos["asientos"]) == 1125
    assert set(datos["asientos"][0]) == {"numero", "etiqueta", "fila", "bloque", "posicion", "tipo"}


def test_datos_asiento(db):
    from apps.auditorio.serializers import datos_asiento
    assert datos_asiento(Asiento.objects.get(numero=46)) == {
        "etiqueta": "P46", "numero": 46, "fila": 2, "bloque": "A", "posicion": 1}
