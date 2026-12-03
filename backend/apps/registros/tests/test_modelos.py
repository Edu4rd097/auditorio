import pytest
from django.db import IntegrityError, transaction

from apps.auditorio.models import Asiento
from apps.registros.models import AsistenteGeneral, UsuarioEspecial


def test_correo_unico(db, especial_factory):
    especial_factory(correo="a@b.test")
    with pytest.raises(IntegrityError), transaction.atomic():
        especial_factory(correo="a@b.test")


def test_correo_en_minusculas(db, especial_factory):
    reg, _ = especial_factory(correo="  Foo@B.TEST ")
    reg.refresh_from_db()
    assert reg.correo == "foo@b.test"


def test_clave_unica_se_calcula_y_es_unica(db, general_factory):
    reg, _ = general_factory(nombres="José", apellido_paterno="Pérez", apellido_materno="García")
    assert reg.clave_unica
    with pytest.raises(IntegrityError), transaction.atomic():
        general_factory(nombres="jose ", apellido_paterno="PEREZ", apellido_materno="garcia",
                        pais=reg.pais, estado=reg.estado)


def test_factories_devuelven_tupla_y_rangos(db, general_factory, especial_factory):
    g, tg = general_factory()
    e, te = especial_factory()
    assert isinstance(tg, str) and isinstance(te, str)
    assert g.asiento.numero == 136 and g.asiento.tipo == Asiento.Tipo.GENERAL
    assert e.asiento.numero == 1 and e.asiento.tipo == Asiento.Tipo.ESPECIAL
    g2, _ = general_factory()
    assert g2.asiento.numero == 137
    assert g.token_hash != tg and g.folio.startswith("G-") and e.folio.startswith("E-")
    assert g.nombre_completo.startswith(g.nombres)


def test_asiento_unico_por_registro(db, general_factory):
    g, _ = general_factory()
    with pytest.raises(IntegrityError), transaction.atomic():
        general_factory(asiento=g.asiento)


def test_asiento_no_en_ambos_modelos(db, general_factory, especial_factory):
    general_factory()
    especial_factory()
    ids_g = set(AsistenteGeneral.objects.values_list("asiento_id", flat=True))
    ids_e = set(UsuarioEspecial.objects.values_list("asiento_id", flat=True))
    assert not ids_g & ids_e


@pytest.mark.parametrize("entrada,esperado", [
    ("Laura Ríos Garza", ("Laura", "Ríos", "Garza")),
    ("Juan Carlos de la Rosa", ("Juan Carlos de", "la", "Rosa")),
    ("Ana Pérez", ("Ana", "Pérez", "")),
    ("Ana", ("Ana", "", "")),
    ("", ("", "", "")),
])
def test_migracion_separa_nombre_completo(entrada, esperado):
    import importlib
    m = importlib.import_module("apps.registros.migrations.0003_especial_nombre_apellidos")
    assert m.separar(entrada) == esperado


def test_especial_nombre_completo_une_los_tres_campos(especial_factory):
    e, _ = especial_factory(nombres="Laura", apellido_paterno="Ríos", apellido_materno="Garza")
    assert e.nombre_completo == "Laura Ríos Garza"
