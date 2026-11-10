import pytest

URL = "/api/registros/general/"
BASE = {"nombres": "Ana", "apellido_paterno": "Perez", "apellido_materno": "Lopez",
        "telefono": "81 1234 5678"}


def test_mexicano_requiere_estado(api, mx):
    r = api.post(URL, {**BASE, "pais": mx.id})
    assert r.status_code == 400 and "estado" in r.json()


def test_mexicano_completo_201(api, mx, nl, settings):
    r = api.post(URL, {**BASE, "pais": mx.id, "estado": nl.id})
    cuerpo = r.json()
    assert r.status_code == 201
    assert cuerpo["tipo"] == "GENERAL" and cuerpo["nombre_completo"] == "Ana Perez Lopez"
    assert cuerpo["url_privada"] == f"{settings.URL_PUBLICA_FRONTEND}/mi-asiento/{cuerpo['token']}"
    assert set(cuerpo["asiento"]) == {"etiqueta", "numero", "fila", "bloque", "posicion"}


def test_extranjero_sin_estado_ok(api, pais_es):
    r = api.post(URL, {**BASE, "pais": pais_es.id})
    assert r.status_code == 201 and r.json()["asiento"]["etiqueta"] == "P136"


def test_extranjero_con_estado_rechazado(api, pais_es, nl):
    r = api.post(URL, {**BASE, "pais": pais_es.id, "estado": nl.id})
    assert r.status_code == 400 and "estado" in r.json()


def test_municipio_se_ignora(api, pais_es):
    r = api.post(URL, {**BASE, "pais": pais_es.id, "municipio": 123})
    assert r.status_code == 201


def test_telefono_obligatorio(api, pais_es):
    datos = {k: v for k, v in BASE.items() if k != "telefono"}
    r = api.post(URL, {**datos, "pais": pais_es.id})
    assert r.status_code == 400 and "telefono" in r.json()


@pytest.mark.parametrize("valor", ["abc", "123", "", "+12"])
def test_telefono_invalido_400(api, pais_es, valor):
    r = api.post(URL, {**BASE, "pais": pais_es.id, "telefono": valor})
    assert r.status_code == 400 and "telefono" in r.json()


def test_telefono_se_guarda_normalizado_y_no_se_expone(api, pais_es):
    from apps.registros.models import AsistenteGeneral
    r = api.post(URL, {**BASE, "pais": pais_es.id})
    assert r.status_code == 201
    assert AsistenteGeneral.objects.get().telefono == "+528112345678"
    assert "telefono" not in r.json()
    assert "5678" not in r.content.decode()


def test_telefono_no_forma_parte_de_la_clave(api, pais_es):
    api.post(URL, {**BASE, "pais": pais_es.id})
    r = api.post(URL, {**BASE, "pais": pais_es.id, "telefono": "+5215512345678"})
    assert r.status_code == 409


def test_id_invalido_400(api, db):
    assert api.post(URL, {**BASE, "pais": 999999}).status_code == 400


def test_nombres_vacios_o_largos_400(api, pais_es):
    assert api.post(URL, {**BASE, "pais": pais_es.id, "nombres": "   "}).status_code == 400
    assert api.post(URL, {**BASE, "pais": pais_es.id, "nombres": "x" * 121}).status_code == 400


def test_recorta_espacios(api, pais_es):
    r = api.post(URL, {**BASE, "nombres": "  Ana  ", "pais": pais_es.id})
    assert r.json()["nombre_completo"] == "Ana Perez Lopez"


def test_no_acepta_asiento_del_cliente(api, pais_es):
    r = api.post(URL, {**BASE, "pais": pais_es.id, "asiento": 5})
    assert r.json()["asiento"]["numero"] == 136


def test_duplicado_409(api, pais_es):
    api.post(URL, {**BASE, "pais": pais_es.id})
    r = api.post(URL, {**BASE, "pais": pais_es.id})
    assert r.status_code == 409 and r.json()["codigo"] == "duplicado"
    assert r.json()["detalle"] == "Ya existe un registro con estos datos."


def test_cupo_lleno_409(api, pais_es, llenar_generales):
    llenar_generales(1125)
    r = api.post(URL, {**BASE, "pais": pais_es.id})
    assert r.status_code == 409 and r.json()["codigo"] == "cupo_lleno"
    assert r.json()["detalle"] == "Ya no hay asientos disponibles."


def test_asignacion_ocupada_503(api, pais_es, monkeypatch):
    from apps.registros import views

    def falla(datos, es_demo=False):
        raise views.AsignacionOcupada()
    monkeypatch.setattr(views, "registrar_general", falla)
    r = api.post(URL, {**BASE, "pais": pais_es.id})
    assert r.status_code == 503 and r.json()["codigo"] == "reintentar"
    assert r.json()["detalle"] == "Hay muchos registros en este momento. Intenta de nuevo."


def test_throttle_registro_configurable(settings):
    assert settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]["registro"] == "120/min"
