import pytest

from apps.auditorio.models import Asiento
from apps.registros import services
from apps.registros.models import AsistenteGeneral
from apps.registros.services import (
    CupoLleno, RegistroDuplicado, registrar_especial, registrar_general)


def test_generales_empiezan_en_p136(db, datos_general):
    a, _ = registrar_general(datos_general("Ana"))
    b, _ = registrar_general(datos_general("Beto"))
    assert (a.asiento.numero, b.asiento.numero) == (136, 137)


def test_especiales_en_filas_1_a_3(db, datos_especial):
    e, _ = registrar_especial(datos_especial("x@e.test"))
    assert e.asiento.numero == 1


def test_ultimo_asiento_y_cupo_lleno(db, llenar_generales, datos_general):
    llenar_generales(hasta=1124)
    ultimo, _ = registrar_general(datos_general("Ultimo"))
    assert ultimo.asiento.numero == 1125
    with pytest.raises(CupoLleno):
        registrar_general(datos_general("Sobra"))


def test_reintenta_si_asiento_ganado_por_otro(db, datos_general, general_factory, monkeypatch):
    real = services.primer_libre
    ganado = Asiento.objects.get(numero=136)
    general_factory(asiento=ganado)  # otro registro ya tomo P136
    llamadas = []

    def falso(tipo):
        llamadas.append(tipo)
        return ganado if len(llamadas) == 1 else real(tipo)

    monkeypatch.setattr(services, "primer_libre", falso)
    nuevo, token = registrar_general(datos_general("Nuevo"))
    assert nuevo.asiento.numero == 137
    assert len(llamadas) == 2
    assert token


def test_duplicado_general(db, datos_general):
    registrar_general(datos_general("Ana"))
    with pytest.raises(RegistroDuplicado):
        registrar_general(datos_general("ANA"))


def test_duplicado_no_consume_asiento(db, datos_general):
    a, _ = registrar_general(datos_general("Ana"))
    with pytest.raises(RegistroDuplicado):
        registrar_general(datos_general("ANA"))
    b, _ = registrar_general(datos_general("Beto"))
    assert (a.asiento.numero, b.asiento.numero) == (136, 137)


def test_duplicado_especial_por_correo(db, datos_especial):
    registrar_especial(datos_especial("x@e.test"))
    with pytest.raises(RegistroDuplicado):
        registrar_especial(datos_especial("X@E.test"))


def test_token_en_claro_coincide_con_hash_y_demo(db, datos_general):
    from apps.registros.utils import hash_token
    reg, token = registrar_general(datos_general("Ana"), es_demo=True)
    assert reg.token_hash == hash_token(token)
    assert reg.es_demo is True
    assert AsistenteGeneral.objects.count() == 1


def test_regenera_folio_si_colisiona(db, datos_general, general_factory, monkeypatch):
    existente, _ = general_factory()
    folios = iter([existente.folio, "G-NUEVO2"])
    monkeypatch.setattr(services, "nuevo_folio", lambda prefijo: next(folios))
    reg, _ = registrar_general(datos_general("Ana"))
    assert reg.folio == "G-NUEVO2"


def test_asignacion_ocupada_tras_agotar_reintentos(db, datos_general, general_factory, monkeypatch):
    ocupado = Asiento.objects.get(numero=136)
    general_factory(asiento=ocupado)
    monkeypatch.setattr(services, "primer_libre", lambda tipo: ocupado)
    with pytest.raises(services.AsignacionOcupada):
        registrar_general(datos_general("Ana"))
