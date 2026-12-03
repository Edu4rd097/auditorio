import logging

import pytest

from apps.registros.correo import enviar_confirmacion
from apps.registros.models import UsuarioEspecial

URL_E = "/api/registros/especial/"
URL_G = "/api/registros/general/"
TEL = "8112345678"


def nombre(n):
    return {"nombres": n, "apellido_paterno": "Paterno", "apellido_materno": "Materno"}


def test_especial_asigna_p1_y_envia_correo(api, mx, nl, mailoutbox,
                                           django_capture_on_commit_callbacks):
    with django_capture_on_commit_callbacks(execute=True):
        r = api.post(URL_E, {"telefono": TEL, "nombres": "Laura", "apellido_paterno": "Ríos", "apellido_materno": "Garza", "correo": "Laura@Ejemplo.test",
                             "pais": mx.id, "estado": nl.id})
    assert len(mailoutbox) == 1 and "P1" in mailoutbox[0].body
    assert "/mi-asiento/" in mailoutbox[0].body
    assert r.status_code == 201 and r.json()["asiento"]["etiqueta"] == "P1"
    assert r.json()["tipo"] == "ESPECIAL"
    assert r["Cache-Control"] == "no-store"
    assert UsuarioEspecial.objects.get().correo == "laura@ejemplo.test"


def test_correo_contiene_datos_del_evento(api, pais_es, mailoutbox, settings, django_capture_on_commit_callbacks):
    settings.EVENTO_NOMBRE = "Gala"
    settings.EVENTO_FECHA = "20 de noviembre"
    settings.EVENTO_LUGAR = "Auditorio Central"
    settings.URL_PUBLICA_FRONTEND = "https://sitio.test"
    with django_capture_on_commit_callbacks(execute=True):
        r = api.post(URL_E, {"telefono": TEL, "nombres": "Laura", "apellido_paterno": "Ríos", "apellido_materno": "Garza", "correo": "l@x.test",
                             "pais": pais_es.id})
    cuerpo = r.json()
    assert len(mailoutbox) == 1
    msg = mailoutbox[0]
    assert msg.to == ["l@x.test"] and msg.subject == "Confirmación de registro - Gala"
    for texto in ("Laura Ríos Garza", "P1", "Fila: 1", "Bloque: A", cuerpo["folio"], "Gala",
                  "20 de noviembre", "Auditorio Central"):
        assert texto in msg.body
    assert f"https://sitio.test/mi-asiento/{cuerpo['token']}" in msg.body
    html = msg.alternatives[0][0]
    assert "P1" in html and cuerpo["token"] in html


def test_correo_duplicado_insensible_a_mayusculas(api, pais_es):
    api.post(URL_E, {"telefono": TEL, **nombre("A"), "correo": "a@x.test", "pais": pais_es.id})
    r = api.post(URL_E, {"telefono": TEL, **nombre("B"), "correo": "A@X.TEST", "pais": pais_es.id})
    assert r.status_code == 409 and r.json()["codigo"] == "duplicado"


def test_falla_de_correo_no_revierte(api, pais_es, settings, caplog,
                                    django_capture_on_commit_callbacks):
    settings.MAILERS = {"default": {"BACKEND": "apps.registros.tests.backend_roto.Backend"}}
    with caplog.at_level(logging.ERROR, logger="apps.registros"),             django_capture_on_commit_callbacks(execute=True):
        r = api.post(URL_E, {"telefono": TEL, **nombre("C"), "correo": "c@x.test", "pais": pais_es.id})
    assert r.status_code == 201
    assert UsuarioEspecial.objects.filter(correo="c@x.test").exists()
    assert any("correo" in m.lower() for m in caplog.messages)


def test_enviar_confirmacion_devuelve_false_si_falla(especial_factory, settings):
    settings.MAILERS = {"default": {"BACKEND": "apps.registros.tests.backend_roto.Backend"}}
    registro, token = especial_factory()
    assert enviar_confirmacion(registro, token) is False


def test_mexicano_requiere_estado(api, mx):
    r = api.post(URL_E, {"telefono": TEL, **nombre("A"), "correo": "a@x.test", "pais": mx.id})
    assert r.status_code == 400 and "estado" in r.json()


def test_extranjero_no_lleva_estado(api, pais_es, nl):
    r = api.post(URL_E, {"telefono": TEL, **nombre("A"), "correo": "a@x.test", "pais": pais_es.id,
                         "estado": nl.id})
    assert r.status_code == 400 and "estado" in r.json()


@pytest.mark.parametrize("cuerpo", [
    {**nombre("A"), "nombres": "   ", "correo": "a@x.test"},
    {**nombre("A"), "apellido_paterno": "A" * 121, "correo": "a@x.test"},
    {**nombre("A"), "apellido_materno": "", "correo": "a@x.test"},
    {**nombre("A"), "correo": "no-es-correo"},
])
def test_datos_invalidos_400(api, pais_es, cuerpo):
    assert api.post(URL_E, {"telefono": TEL, **cuerpo, "pais": pais_es.id}).status_code == 400


def test_general_responde_tipo_general_y_no_store(api, mx, nl):
    r = api.post(URL_G, {"nombres": "Ana", "apellido_paterno": "Perez", "apellido_materno": "Lopez",
                         "telefono": "8112345678", "pais": mx.id, "estado": nl.id})
    assert r.status_code == 201 and r.json()["tipo"] == "GENERAL"
    assert r["Cache-Control"] == "no-store"


def test_falla_de_correo_queda_en_bitacora(especial_factory, settings):
    from apps.auditoria.models import RegistroAuditoria
    settings.MAILERS = {"default": {"BACKEND": "apps.registros.tests.backend_roto.Backend"}}
    registro, token = especial_factory()
    assert enviar_confirmacion(registro, token) is False
    reg = RegistroAuditoria.objects.get(accion="correo_fallido")
    assert reg.objeto == registro.folio and reg.usuario is None


def test_falla_de_bitacora_no_rompe_enviar_confirmacion(especial_factory, settings, monkeypatch):
    settings.MAILERS = {"default": {"BACKEND": "apps.registros.tests.backend_roto.Backend"}}

    def roto(*a, **k):
        raise RuntimeError("bitacora caida")
    monkeypatch.setattr("apps.registros.correo.registrar", roto)
    registro, token = especial_factory()
    assert enviar_confirmacion(registro, token) is False


def test_telefono_obligatorio_y_validado(api, pais_es):
    base = {**nombre("A"), "correo": "a@x.test", "pais": pais_es.id}
    r = api.post(URL_E, base)
    assert r.status_code == 400 and "telefono" in r.json()
    r = api.post(URL_E, {**base, "telefono": "abc"})
    assert r.status_code == 400 and "telefono" in r.json()


def test_telefono_normalizado_y_no_expuesto(api, pais_es):
    r = api.post(URL_E, {**nombre("A"), "correo": "a@x.test", "pais": pais_es.id,
                         "telefono": "81 1234-5678"})
    assert r.status_code == 201
    assert UsuarioEspecial.objects.get().telefono == "+528112345678"
    assert "telefono" not in r.json()
    assert "5678" not in r.content.decode()
