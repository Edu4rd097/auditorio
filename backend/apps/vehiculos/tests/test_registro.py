import io
import os
from datetime import date

import pytest
from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image

from apps.vehiculos.models import Vehiculo
from apps.vehiculos.utils import (
    enlace_llamada,
    enlace_whatsapp,
    normalizar_placas,
    normalizar_telefono,
)

URL_V = "/api/vehiculos/"
VEH = {"propietario": "  Ana Torres ", "marca": "Nissan", "modelo": "Versa", "anio": 2020,
       "placas": "ABC-123-D", "telefono": "81 1234-5678"}


@pytest.fixture(autouse=True)
def media_tmp(settings, tmp_path, db):
    settings.MEDIA_ROOT = tmp_path


def test_telefono_normaliza_y_whatsapp():
    assert normalizar_telefono("81 1234-5678") == "+528112345678"
    assert enlace_whatsapp("+528112345678") == "https://wa.me/528112345678"
    assert enlace_llamada("+528112345678") == "tel:+528112345678"


@pytest.mark.parametrize("entrada,esperado", [
    ("528112345678", "+528112345678"),
    ("+34 600 123 456", "+34600123456"),
    ("0034 600 123 456", "+34600123456"),
    ("+1 (555) 123-4567", "+15551234567"),
    ("15551234567", "+15551234567"),
    ("+44 20 7946 0958", "+442079460958"),
    ("+86 138 0013 8000", "+8613800138000"),
    ("+683 4002", "+6834002"),
    ("+49 1512 3456 7890", "+49151234567890"),
    ("+123456789012345", "+123456789012345"),
    ("+1234567890123456", None),
    ("+683 400", None),
    ("+0 555 123 4567", None),
    ("812345678", None),
    ("12345", None),
    ("abc", None),
    ("+52 81 1234 5678 ext 3", None),
])
def test_telefono_formatos(entrada, esperado):
    if esperado is None:
        with pytest.raises(ValidationError):
            normalizar_telefono(entrada)
    else:
        assert normalizar_telefono(entrada) == esperado


def test_normalizar_placas():
    assert normalizar_placas("abc 123-d") == "ABC123D"


def test_registro_ok(api, foto_png):
    r = api.post(URL_V, {**VEH, "foto": foto_png("../../malo.php")}, format="multipart")
    assert r.status_code == 201
    assert r.json() == {"placas": "ABC123D", "propietario": "Ana Torres"}
    assert r["Cache-Control"] == "no-store"
    v = Vehiculo.objects.get()
    assert v.telefono == "+528112345678" and v.es_demo is False
    assert v.foto.name.startswith("vehiculos/") and v.foto.name.endswith(".png")
    assert "malo" not in v.foto.name and os.path.exists(v.foto.path)


def test_placas_duplicadas_otro_formato(api, foto_png):
    api.post(URL_V, {**VEH, "placas": "ABC-123-D", "foto": foto_png()}, format="multipart")
    r = api.post(URL_V, {**VEH, "placas": "abc 123 d", "foto": foto_png()}, format="multipart")
    assert r.status_code == 409
    assert r.json() == {"codigo": "duplicado", "detalle": "Estas placas ya están registradas."}
    assert Vehiculo.objects.count() == 1


def test_duplicado_por_carrera(api, foto_png, monkeypatch, settings):
    api.post(URL_V, {**VEH, "foto": foto_png()}, format="multipart")
    from django.db.models import QuerySet
    monkeypatch.setattr(QuerySet, "exists", lambda self: False)
    r = api.post(URL_V, {**VEH, "foto": foto_png()}, format="multipart")
    assert r.status_code == 409 and r.json()["codigo"] == "duplicado"
    assert len(os.listdir(settings.MEDIA_ROOT / "vehiculos")) == 1


@pytest.mark.parametrize("anio", [1949, date.today().year + 2])
def test_anio_invalido(api, foto_png, anio):
    r = api.post(URL_V, {**VEH, "anio": anio, "foto": foto_png()}, format="multipart")
    assert r.status_code == 400 and "anio" in r.json()


@pytest.mark.parametrize("anio", [1950, date.today().year + 1])
def test_anio_limites_validos(api, foto_png, anio):
    r = api.post(URL_V, {**VEH, "anio": anio, "foto": foto_png()}, format="multipart")
    assert r.status_code == 201


@pytest.mark.parametrize("placas", ["AB-1", "ABCDEFGHIJK", "---"])
def test_placas_longitud_invalida(api, foto_png, placas):
    r = api.post(URL_V, {**VEH, "placas": placas, "foto": foto_png()}, format="multipart")
    assert r.status_code == 400 and "placas" in r.json()


def test_telefono_invalido(api, foto_png):
    r = api.post(URL_V, {**VEH, "telefono": "123", "foto": foto_png()}, format="multipart")
    assert r.status_code == 400 and "telefono" in r.json()


def test_propietario_solo_espacios(api, foto_png):
    r = api.post(URL_V, {**VEH, "propietario": "   ", "foto": foto_png()}, format="multipart")
    assert r.status_code == 400 and "propietario" in r.json()


def test_foto_no_imagen_rechazada(api):
    falso = SimpleUploadedFile("foto.png", b"esto es texto, no una imagen", content_type="image/png")
    r = api.post(URL_V, {**VEH, "foto": falso}, format="multipart")
    assert r.status_code == 400 and "foto" in r.json()


def test_foto_formato_no_permitido(api):
    buf = io.BytesIO()
    Image.new("RGB", (4, 4)).save(buf, format="GIF")
    gif = SimpleUploadedFile("foto.png", buf.getvalue(), content_type="image/png")
    r = api.post(URL_V, {**VEH, "foto": gif}, format="multipart")
    assert r.status_code == 400 and "foto" in r.json()


def test_foto_mayor_5mb_rechazada(api, foto_png):
    base = foto_png().read()
    grande = SimpleUploadedFile("foto.png", base + b"\0" * (5 * 1024 * 1024), content_type="image/png")
    r = api.post(URL_V, {**VEH, "foto": grande}, format="multipart")
    assert r.status_code == 400 and "foto" in r.json()


def test_todos_obligatorios(api):
    r = api.post(URL_V, {}, format="multipart")
    assert r.status_code == 400
    assert set(r.json()) >= {"propietario", "marca", "modelo", "anio", "placas", "foto", "telefono"}


def test_vehiculo_factory(vehiculo_factory):
    a, b = vehiculo_factory(), vehiculo_factory(marca="Otra")
    assert a.placas != b.placas and b.marca == "Otra" and a.foto.name.startswith("vehiculos/")


def test_foto_bomba_de_descompresion_rechazada(api):
    buf = io.BytesIO()
    Image.new("1", (6000, 5000)).save(buf, format="PNG")
    assert len(buf.getvalue()) < 5 * 1024 * 1024
    bomba = SimpleUploadedFile("foto.png", buf.getvalue(), content_type="image/png")
    r = api.post(URL_V, {**VEH, "foto": bomba}, format="multipart")
    assert r.status_code == 400 and "foto" in r.json()


def test_telefono_digitos_unicode_rechazados():
    with pytest.raises(ValidationError):
        normalizar_telefono("٨١١٢٣٤٥٦٧٨")


def test_placas_no_pliegan_unicode():
    assert normalizar_placas("ſABC12") == "ABC12"
