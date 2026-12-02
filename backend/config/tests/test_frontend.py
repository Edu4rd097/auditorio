import re

import pytest
from django.http import Http404
from django.test import RequestFactory, override_settings

from config.frontend import indice_frontend

PATRON = r"^(?!api/|static/|media/)(?:[^.]*/)*[^./]*/?$"


def _cuerpo(respuesta):
    return b"".join(respuesta.streaming_content)


def test_indice_frontend_devuelve_index_sin_cache(tmp_path):
    (tmp_path / "index.html").write_text("<app-root></app-root>", encoding="utf-8")
    with override_settings(FRONTEND_DIST=tmp_path):
        respuesta = indice_frontend(RequestFactory().get("/admin/mapa"))
    assert respuesta.status_code == 200
    assert respuesta["Cache-Control"] == "no-cache"
    assert respuesta["Content-Type"].startswith("text/html")
    assert b"app-root" in _cuerpo(respuesta)


def test_indice_frontend_sin_compilar_es_404(tmp_path):
    with override_settings(FRONTEND_DIST=tmp_path):
        with pytest.raises(Http404):
            indice_frontend(RequestFactory().get("/"))
    with override_settings(FRONTEND_DIST=None):
        with pytest.raises(Http404):
            indice_frontend(RequestFactory().get("/"))


@pytest.mark.parametrize("ruta,coincide", [
    ("", True),
    ("admin/mapa", True),
    ("admin/mapa/", True),
    ("mi-asiento/abc_DEF-123", True),
    ("vehiculos/registro", True),
    ("api/salud/", False),
    ("static/x", False),
    ("media/foto.jpg", False),
    ("main-ABCD1234.js", False),
    ("docs/reglamento.pdf", False),
])
def test_patron_de_rutas_del_frontend(ruta, coincide):
    assert bool(re.match(PATRON, ruta)) is coincide


def test_pruebas_no_sirven_frontend():
    from django.conf import settings
    assert settings.SERVIR_FRONTEND is False
