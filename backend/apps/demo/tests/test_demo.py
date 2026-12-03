import os
import re

import pytest
from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.core.management.base import CommandError

from apps.auditoria.models import RegistroAuditoria
from apps.demo import datos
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
    assert not AsistenteGeneral.objects.filter(es_demo=False).exists()
    assert not UsuarioEspecial.objects.filter(es_demo=False).exists()
    assert not Vehiculo.objects.filter(es_demo=False).exists()
    assert UsuarioEspecial.objects.filter(correo="demo.1@ejemplo.test").exists()
    mx = AsistenteGeneral.objects.filter(pais__iso2="MX").count()
    assert 600 < mx < 780
    telefonos = (list(AsistenteGeneral.objects.values_list("telefono", flat=True))
                 + list(UsuarioEspecial.objects.values_list("telefono", flat=True)))
    assert all(re.fullmatch(r"\+5281\d{8}", t) for t in telefonos)
    assert len(set(telefonos)) == len(telefonos)
    v = Vehiculo.objects.first()
    assert re.fullmatch(r"[A-Z]{3}\d{4}", v.placas) and re.fullmatch(r"\+5281\d{8}", v.telefono)
    assert v.foto.width == 800


def _huella():
    return (list(AsistenteGeneral.objects.order_by("asiento_id").values_list("clave_unica", flat=True)),
            list(Vehiculo.objects.order_by("id").values_list("placas", flat=True)))


def test_deterministico(cargar):
    cargar(vehiculos=4, semilla=7)
    a = _huella()
    call_command("demo_borrar")
    cargar(vehiculos=4, semilla=7)
    assert a == _huella() and len(a[0]) == 990 and len(a[1]) == 4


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


def test_borrar_respeta_usuarios_y_vehiculos_reales(cargar, vehiculo_factory):
    User = get_user_model()
    User.objects.create_user(username="demo_real", password="x")
    User.objects.create_superuser(username="demo_admin", password="x")
    real = vehiculo_factory()
    cargar(vehiculos=1)
    call_command("demo_borrar")
    assert User.objects.filter(username__in=["demo_real", "demo_admin"]).count() == 2
    assert list(Vehiculo.objects.all()) == [real]


def test_usuarios_reales_no_bloquean_la_carga(cargar):
    User = get_user_model()
    User.objects.create_user(username="demo_real", password="x")
    User.objects.create_superuser(username="demo_admin", password="x")
    cargar(vehiculos=0)
    assert User.objects.filter(username__startswith="demo_").count() == 5


def test_superusuario_con_nombre_demo_no_se_borra(cargar):
    User = get_user_model()
    User.objects.create_superuser(username="demo_general", password="x")
    call_command("demo_borrar")
    assert User.objects.get(username="demo_general").is_superuser


def test_fallo_limpia_fotos_y_filas(cargar, monkeypatch, settings):
    from apps.demo.management.commands import demo_cargar

    def falla(self):
        raise RuntimeError("fallo simulado")
    monkeypatch.setattr(demo_cargar.Command, "_admins", falla)
    with pytest.raises(RuntimeError):
        cargar(vehiculos=3)
    carpeta = settings.MEDIA_ROOT / "vehiculos"
    assert not carpeta.exists() or not list(carpeta.iterdir())
    assert not Vehiculo.objects.exists() and not AsistenteGeneral.objects.exists()


def test_credenciales_se_imprimen_aunque_falle_la_escritura(cargar, tmp_path, capsys):
    with pytest.raises(CommandError):
        call_command("demo_cargar", vehiculos=0, credenciales=str(tmp_path / "no" / "existe" / "c.txt"))
    assert "demo_general" in capsys.readouterr().out


def test_cargar_se_niega_sin_debug(db, tmp_path, settings):
    settings.DEBUG = False
    with pytest.raises(CommandError):
        call_command("demo_cargar", credenciales=str(tmp_path / "c.txt"), vehiculos=0)
    assert not AsistenteGeneral.objects.exists()


def test_hay_foto_real_para_cada_marca_y_modelo():
    from PIL import Image

    from apps.demo.management.commands.demo_cargar import archivo_foto
    for marca, modelos in datos.MARCAS.items():
        for modelo in modelos:
            ruta = archivo_foto(marca, modelo)
            assert ruta.is_file(), ruta.name
            with Image.open(ruta) as img:
                assert img.format == "JPEG" and img.width == 800
    assert archivo_foto("SEAT", "León").name == "seat-leon.jpg"
    assert archivo_foto("Honda", "CR-V").name == "honda-cr-v.jpg"
    assert archivo_foto("Mazda", "Mazda 3").name == "mazda-mazda-3.jpg"


def test_libres_deja_asientos_vacios(cargar):

    cargar(vehiculos=0, libres=150)
    ocupados = AsistenteGeneral.objects.count() + UsuarioEspecial.objects.count()
    assert ocupados == Asiento.objects.count() - 150


def test_parte_de_los_vehiculos_son_de_asistentes(cargar):
    cargar(vehiculos=20)
    telefonos = set(AsistenteGeneral.objects.values_list("telefono", flat=True)) \
        | set(UsuarioEspecial.objects.values_list("telefono", flat=True))
    con_dueno = [v for v in Vehiculo.objects.all() if v.telefono in telefonos]
    assert len(con_dueno) == 12
    assert len({v.telefono for v in con_dueno}) == 12  # un vehículo por asistente
