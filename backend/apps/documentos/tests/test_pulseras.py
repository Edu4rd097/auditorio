import math

from django.conf import settings
from reportlab.lib.pagesizes import landscape, letter
from reportlab.lib.units import mm

from apps.documentos import pulseras
from apps.documentos.pulseras import PULSERAS_POR_PAGINA, generar_pulseras

from .utils_pdf import paginas_pdf, texto_pdf

URL = "/api/admin/pulseras.pdf"


def test_geometria_cabe_en_la_pagina():
    ancho, alto = landscape(letter)
    assert pulseras.TIRA_W <= ancho - 2 * pulseras.MARGEN_X + 0.01
    usado = PULSERAS_POR_PAGINA * pulseras.TIRA_H + (PULSERAS_POR_PAGINA - 1) * pulseras.SEPARACION
    assert usado <= alto - 2 * 10 * mm + 0.01
    assert pulseras.TIRA_W == 254 * mm and pulseras.TIRA_H == 25 * mm
    assert PULSERAS_POR_PAGINA == 7


def test_pulsera_individual(api_como, general_factory):
    g, _ = general_factory()
    r = api_como("general").get(f"{URL}?folios={g.folio}")
    assert r.status_code == 200
    assert r["Content-Type"] == "application/pdf"
    assert 'filename="pulseras.pdf"' in r["Content-Disposition"]
    assert r["Cache-Control"] == "no-store"
    texto = texto_pdf(r.content)
    assert g.asiento.etiqueta in texto and g.folio in texto
    assert g.nombre_completo in texto and settings.EVENTO_NOMBRE in texto
    assert "Asistente general" in texto


def test_lote_por_tipo_paginas(api_como, general_factory):
    for _ in range(9):
        general_factory()
    assert math.ceil(9 / PULSERAS_POR_PAGINA) == 2
    r = api_como("general").get(f"{URL}?tipo=general")
    assert paginas_pdf(r.content) == 2


def test_todos_incluye_especiales_y_orden(api_como, general_factory, especial_factory):
    g, _ = general_factory()
    e, _ = especial_factory()
    texto = texto_pdf(api_como("general").get(URL).content)
    assert "Usuario especial" in texto and "Asistente general" in texto
    primero, segundo = sorted([g, e], key=lambda x: x.asiento.numero)
    assert texto.index(primero.folio) < texto.index(segundo.folio)


def test_folios_ignoran_tipo_y_desconocidos(api_como, general_factory, especial_factory):
    g, _ = general_factory()
    e, _ = especial_factory()
    otro, _ = general_factory()
    r = api_como("general").get(f"{URL}?tipo=general&folios= {e.folio.lower()} ,{g.folio},ZZZZZZZZ")
    texto = texto_pdf(r.content)
    assert e.folio in texto and g.folio in texto and otro.folio not in texto


def test_vacio_404(api_como):
    r = api_como("general").get(f"{URL}?tipo=especial")
    assert r.status_code == 404
    assert r.json() == {"detalle": "No hay registros para generar pulseras."}
    assert api_como("general").get(f"{URL}?folios=NOEXISTE").status_code == 404


def test_tipo_invalido_400(api_como):
    assert api_como("general").get(f"{URL}?tipo=otro").status_code == 400


def test_demasiados_folios_400(api_como):
    folios = ",".join(f"F{i}" for i in range(501))
    assert api_como("general").get(f"{URL}?folios={folios}").status_code == 400


def test_nombre_largo_se_trunca(general_factory):
    g, _ = general_factory(nombres="Maria " * 40)
    texto = texto_pdf(generar_pulseras([g]))
    assert "…" in texto or "..." in texto
    assert g.nombre_completo not in texto


def test_auditoria(api_como, general_factory):
    from apps.auditoria.models import RegistroAuditoria
    general_factory()
    api_como("general").get(f"{URL}?tipo=general")
    reg = RegistroAuditoria.objects.filter(accion="generar_pulseras").latest("id")
    assert reg.detalle == {"tipo": "general", "cantidad": 1}


def test_admin_asientos_no_genera_pulseras(api_como):
    assert api_como("asientos").get(URL).status_code == 403
