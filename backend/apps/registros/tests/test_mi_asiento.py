import pytest

from apps.registros.mi_asiento import buscar_por_token

NO_ENCONTRADO = {"detalle": "No encontrado"}


def test_solo_devuelve_lo_propio(api, general_factory):
    g1, t1 = general_factory()
    general_factory()
    r = api.get(f"/api/mi-asiento/{t1}/")
    datos = r.json()
    assert datos["asiento"]["etiqueta"] == g1.asiento.etiqueta
    assert set(datos) == {"folio", "nombre_completo", "tipo", "asiento"}
    assert datos["tipo"] == "GENERAL"
    assert r["Cache-Control"] == "no-store"


def test_especial(api, especial_factory):
    e, t = especial_factory()
    datos = api.get(f"/api/mi-asiento/{t}/").json()
    assert datos["tipo"] == "ESPECIAL" and datos["folio"] == e.folio


def test_token_alterado_404(api, general_factory):
    _, t = general_factory()
    r = api.get(f"/api/mi-asiento/{t[:-1]}x/")
    assert r.status_code == 404 and r.json() == NO_ENCONTRADO


def test_no_hay_ruta_por_id(api, general_factory):
    g, _ = general_factory()
    assert api.get(f"/api/mi-asiento/{g.id}/").status_code == 404


@pytest.mark.parametrize("token", ["a" * 19, "a" * 101, "a" * 30 + "!", "a" * 30 + "%20"])
def test_token_con_formato_invalido_404(api, token):
    for ruta in (f"/api/mi-asiento/{token}/", f"/api/mi-asiento/{token}/comprobante.pdf"):
        r = api.get(ruta)
        assert r.status_code == 404 and r.json() == NO_ENCONTRADO
        assert r["Cache-Control"] == "no-store"
        assert r["Content-Type"].startswith("application/json")


def test_pdf_token_desconocido_404(api, db):
    r = api.get("/api/mi-asiento/" + "a" * 43 + "/comprobante.pdf")
    assert r.status_code == 404 and r.json() == NO_ENCONTRADO


def test_buscar_por_token(general_factory, especial_factory):
    g, tg = general_factory()
    e, te = especial_factory()
    assert buscar_por_token(tg) == g
    assert buscar_por_token(te) == e
    assert buscar_por_token("x" * 43) is None


def test_pdf(api, general_factory):
    g, t = general_factory()
    r = api.get(f"/api/mi-asiento/{t}/comprobante.pdf")
    assert r["Content-Type"] == "application/pdf" and r.content.startswith(b"%PDF")
    assert r["Cache-Control"] == "no-store"
    assert r["Content-Disposition"] == f'attachment; filename="comprobante-{g.folio}.pdf"'


def test_no_expone_telefono(api, general_factory, especial_factory):
    for crear in (general_factory, especial_factory):
        reg, t = crear()
        r = api.get(f"/api/mi-asiento/{t}/")
        assert "telefono" not in r.json()
        assert reg.telefono not in r.content.decode()
