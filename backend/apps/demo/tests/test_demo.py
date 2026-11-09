import os
import re

import pytest
from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.core.management.base import CommandError

from apps.auditoria.models import RegistroAuditoria
from apps.auditorio.models import Asiento
from apps.registros.models import AsistenteGeneral, UsuarioEspecial
from apps.vehiculos.models import Vehiculo


@pytest.fixture
def cargar(db, tmp_path, settings):
    settings.MEDIA_ROOT = tmp_path / "media"
    settings.DEBUG = True
    creds = tmp_path / "creds.txt"

    def _cargar(**kw):
        call_command("demo_cargar", credenciales=str(creds), **kw)
        return creds
    return _cargar


def test_llena_todo(cargar):
    cargar(vehiculos=5)
    assert AsistenteGeneral.objects.count() == 990 and UsuarioEspecial.objects.count() == 135
    assert not Asiento.objects.filter(asistentegeneral=None, usuarioespecial=None).exists()
    assert Vehiculo.objects.filter(es_demo=True).count() == 5
    assert RegistroAuditoria.objects.filter(accion="demo_cargar").exists()


def test_datos_consistentes(cargar):
    cargar(vehiculos=3)
    claves = list(AsistenteGeneral.objects.values_list("clave_unica", flat=True))
    assert all(claves) and len(set(claves)) == 990
    assert all(a.es_demo for a in AsistenteGeneral.objects.all()[:50])
    assert UsuarioEspecial.objects.filter(correo="demo.1@ejemplo.test").exists()
    mx = AsistenteGeneral.objects.filter(pais__iso2="MX").count()
    assert 600 < mx < 780
    assert AsistenteGeneral.objects.filter(pais__iso2="MX", municipio__isnull=False).count() == mx
    v = Vehiculo.objects.first()
    assert re.fullmatch(r"[A-Z]{3}\d{4}", v.placas) and re.fullmatch(r"\+5281\d{8}", v.telefono)
    assert v.foto.width == 640 and v.foto.height == 400


def test_deterministico(cargar):
    cargar(vehiculos=0, semilla=7)
    a = list(AsistenteGeneral.objects.order_by("asiento_id").values_list("clave_unica", flat=True)[:20])
    call_command("demo_borrar")
    cargar(vehiculos=0, semilla=7)
    b = list(AsistenteGeneral.objects.order_by("asiento_id").values_list("clave_unica", flat=True)[:20])
    assert a == b


def test_credenciales(cargar, capsys):
    creds = cargar(vehiculos=0)
    texto = creds.read_text(encoding="utf-8")
    salida = capsys.readouterr().out
    User = get_user_model()
    for usuario in ("demo_general", "demo_vehiculos", "demo_asientos"):
        assert usuario in texto and usuario in salida
        assert User.objects.get(username=usuario).groups.exists()
    clave = re.search(r"demo_general.*?Contraseña: (\S+)", texto, re.S).group(1)
    assert User.objects.get(username="demo_general").check_password(clave)


def test_se_niega_si_hay_demo(cargar):
    cargar(vehiculos=0)
    with pytest.raises(CommandError):
        cargar(vehiculos=0)
    cargar(vehiculos=1, reiniciar=True)
    assert AsistenteGeneral.objects.count() == 990 and Vehiculo.objects.count() == 1


def test_llena_solo_libres_con_reales(cargar, general_factory):
    general_factory()
    cargar(vehiculos=0)
    assert AsistenteGeneral.objects.count() == 990
    assert AsistenteGeneral.objects.filter(es_demo=True).count() == 989


def test_borrar_respeta_reales(cargar, general_factory, settings):
    cargar(vehiculos=2)
    fotos = [v.foto.path for v in Vehiculo.objects.all()]
    assert fotos and all(os.path.exists(p) for p in fotos)
    AsistenteGeneral.objects.filter(es_demo=True).order_by("asiento_id").first().delete()
    real, _ = general_factory()
    call_command("demo_borrar")
    assert list(AsistenteGeneral.objects.all()) == [real]
    assert Vehiculo.objects.count() == 0 and UsuarioEspecial.objects.count() == 0
    assert not any(os.path.exists(p) for p in fotos)
    assert not get_user_model().objects.filter(username__startswith="demo_").exists()
    assert RegistroAuditoria.objects.filter(accion="demo_borrar").exists()


def test_borrar_bloqueado_sin_debug(db, settings):
    settings.DEBUG = False
    with pytest.raises(CommandError):
        call_command("demo_borrar")
    call_command("demo_borrar", forzar=True)
