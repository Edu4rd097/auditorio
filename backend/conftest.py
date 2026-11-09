# Configuracion comun de pytest.
import itertools
import os

import pytest

# Las pruebas no dependen del .env local: clave real para que settings no exija nada mas.
os.environ.setdefault("DJANGO_SECRET_KEY", "clave-solo-para-pruebas-" + "x" * 40)

_contador = itertools.count(1)


def _siguiente_asiento(tipo, primero):
    from apps.auditorio.models import Asiento
    from apps.registros.models import AsistenteGeneral, UsuarioEspecial
    ocupados = set(AsistenteGeneral.objects.values_list("asiento_id", flat=True)) | \
        set(UsuarioEspecial.objects.values_list("asiento_id", flat=True))
    return (Asiento.objects.filter(tipo=tipo, numero__gte=primero).exclude(pk__in=ocupados)
            .order_by("numero").first())


@pytest.fixture
def general_factory(db):
    """Devuelve (registro, token_claro). Acepta overrides como kwargs."""
    def crear(**kwargs):
        from apps.auditorio.models import Asiento
        from apps.catalogos.models import Estado, Municipio, Pais
        from apps.registros.models import AsistenteGeneral
        from apps.registros.utils import nuevo_folio, nuevo_token
        n = next(_contador)
        pais = Pais.objects.get(iso2="MX")
        estado = Estado.objects.get(pais=pais, nombre="Nuevo León")
        municipio = Municipio.objects.filter(estado=estado).order_by("nombre").first()
        claro, h = nuevo_token()
        datos = dict(nombres=f"Nombre{n}", apellido_paterno=f"Paterno{n}", apellido_materno=f"Materno{n}",
                     pais=pais, estado=estado, municipio=municipio, folio=nuevo_folio("G"), token_hash=h)
        datos.update(kwargs)
        if "asiento" not in datos:
            datos["asiento"] = _siguiente_asiento(Asiento.Tipo.GENERAL, 136)
        return AsistenteGeneral.objects.create(**datos), claro
    return crear


@pytest.fixture
def especial_factory(db):
    """Devuelve (registro, token_claro). Acepta overrides como kwargs."""
    def crear(**kwargs):
        from apps.auditorio.models import Asiento
        from apps.catalogos.models import Pais
        from apps.registros.models import UsuarioEspecial
        from apps.registros.utils import nuevo_folio, nuevo_token
        n = next(_contador)
        claro, h = nuevo_token()
        datos = dict(nombre_completo=f"Especial {n}", correo=f"especial{n}@ejemplo.test",
                     pais=Pais.objects.exclude(iso2="MX").order_by("iso2").first(),
                     folio=nuevo_folio("E"), token_hash=h)
        datos.update(kwargs)
        if "asiento" not in datos:
            datos["asiento"] = _siguiente_asiento(Asiento.Tipo.ESPECIAL, 1)
        return UsuarioEspecial.objects.create(**datos), claro
    return crear


@pytest.fixture
def datos_general(db):
    """Devuelve una funcion nombre -> dict validado para registrar_general.

    La procedencia es fija (Mexico, Nuevo Leon), de modo que dos nombres que solo
    difieren en mayusculas producen la misma clave_unica.
    """
    def crear(nombre):
        from apps.catalogos.models import Estado, Municipio, Pais
        pais = Pais.objects.get(iso2="MX")
        estado = Estado.objects.get(pais=pais, nombre="Nuevo León")
        municipio = Municipio.objects.filter(estado=estado).order_by("nombre").first()
        return dict(nombres=nombre, apellido_paterno="Perez", apellido_materno="Lopez",
                    pais=pais, estado=estado, municipio=municipio)
    return crear


@pytest.fixture
def datos_especial(db):
    """Devuelve una funcion correo -> dict validado para registrar_especial."""
    def crear(correo):
        from apps.catalogos.models import Pais
        pais = Pais.objects.exclude(iso2="MX").order_by("iso2").first()
        return dict(nombre_completo="Invitado Especial", correo=correo, pais=pais, estado=None)
    return crear


@pytest.fixture
def llenar_generales(db):
    """Funcion hasta -> crea con bulk_create registros demo desde P136 hasta ese numero."""
    def llenar(hasta):
        from apps.auditorio.models import Asiento
        from apps.catalogos.models import Estado, Pais
        from apps.registros.models import AsistenteGeneral
        from apps.registros.utils import clave_general, hash_token
        pais = Pais.objects.get(iso2="MX")
        estado = Estado.objects.get(pais=pais, nombre="Nuevo León")
        filas = []
        for asiento in Asiento.objects.filter(tipo=Asiento.Tipo.GENERAL, numero__lte=hasta):
            n = asiento.numero
            nombres, pat, mat = f"Demo{n}", "Relleno", "Prueba"
            filas.append(AsistenteGeneral(
                nombres=nombres, apellido_paterno=pat, apellido_materno=mat,
                pais=pais, estado=estado, municipio=None,
                clave_unica=clave_general(nombres, pat, mat, pais.pk, estado.pk, None),
                asiento=asiento, folio=f"D-{n:05d}", token_hash=hash_token(f"demo{n}"),
                es_demo=True))
        AsistenteGeneral.objects.bulk_create(filas)
    return llenar


@pytest.fixture
def api():
    from rest_framework.test import APIClient
    return APIClient()


@pytest.fixture
def mx(db):
    from apps.catalogos.models import Pais
    return Pais.objects.get(iso2="MX")


@pytest.fixture
def pais_es(db):
    from apps.catalogos.models import Pais
    return Pais.objects.get(iso2="ES")


@pytest.fixture
def nl(mx):
    from apps.catalogos.models import Estado
    return Estado.objects.get(pais=mx, nombre="Nuevo León")


def _png_bytes(color=(200, 30, 30)):
    import io

    from PIL import Image
    buf = io.BytesIO()
    Image.new("RGB", (4, 4), color).save(buf, format="PNG")
    return buf.getvalue()


@pytest.fixture
def foto_png():
    """Fabrica que devuelve un SimpleUploadedFile nuevo con un PNG real diminuto."""
    from django.core.files.uploadedfile import SimpleUploadedFile

    def crear(nombre="foto.png"):
        return SimpleUploadedFile(nombre, _png_bytes(), content_type="image/png")
    return crear


@pytest.fixture
def vehiculo_factory(db, settings, tmp_path):
    """Crea un Vehiculo directo con una imagen real pequena. Acepta overrides."""
    from django.core.files.base import ContentFile

    settings.MEDIA_ROOT = tmp_path

    def crear(**kwargs):
        from apps.vehiculos.models import Vehiculo
        n = next(_contador)
        datos = dict(propietario=f"Propietario {n}", marca="Marca", modelo="Modelo", anio=2020,
                     placas=f"TST{n:05d}", telefono="+528112345678")
        datos.update(kwargs)
        if "foto" not in datos:
            datos["foto"] = ContentFile(_png_bytes(), name="foto.png")
        return Vehiculo.objects.create(**datos)
    return crear


@pytest.fixture(autouse=True)
def _limpiar_throttle():
    """Los contadores de throttle viven en cache local; se reinician entre pruebas."""
    from django.core.cache import cache
    cache.clear()
    yield


@pytest.fixture
def admin_factory(db):
    """Crea un usuario administrador. rol: general | vehiculos | asientos."""
    def crear(usuario, rol, contrasena="Prueba-123456"):
        from django.contrib.auth import get_user_model
        from django.contrib.auth.models import Group

        from apps.cuentas.permisos import ROLES
        user = get_user_model().objects.create_user(username=usuario, password=contrasena)
        user.groups.add(Group.objects.get(name=ROLES[rol]))
        return user
    return crear


@pytest.fixture
def api_como(admin_factory):
    """Fabrica rol -> APIClient con sesion iniciada (force_login)."""
    from rest_framework.test import APIClient

    def crear(rol):
        cliente = APIClient()
        cliente.force_login(admin_factory(f"admin_{rol}_{next(_contador)}", rol))
        return cliente
    return crear
