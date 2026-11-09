# Configuracion comun de pytest.
import itertools

import pytest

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
