from django.contrib.auth import get_user_model
from django.core.files.storage import default_storage
from django.db import transaction

from apps.registros.models import AsistenteGeneral, UsuarioEspecial
from apps.vehiculos.models import Vehiculo

USUARIOS_DEMO = ("demo_general", "demo_vehiculos", "demo_asientos")


def usuarios_demo():
    """Solo las tres cuentas que crea el cargador; nunca superusuarios."""
    return get_user_model().objects.filter(username__in=USUARIOS_DEMO, is_superuser=False)


def hay_datos_demo() -> bool:
    return (AsistenteGeneral.objects.filter(es_demo=True).exists()
            or UsuarioEspecial.objects.filter(es_demo=True).exists()
            or Vehiculo.objects.filter(es_demo=True).exists()
            or usuarios_demo().exists())


def borrar_demo() -> dict:
    """Elimina solo lo marcado como demo (incluidas las fotos) y los admins demo_*."""
    with transaction.atomic():
        fotos = [n for n in Vehiculo.objects.filter(es_demo=True).values_list("foto", flat=True) if n]
        conteos = {
            "generales": AsistenteGeneral.objects.filter(es_demo=True).delete()[0],
            "especiales": UsuarioEspecial.objects.filter(es_demo=True).delete()[0],
            "vehiculos": Vehiculo.objects.filter(es_demo=True).delete()[0],
            "usuarios": usuarios_demo().delete()[0],
        }
    for nombre in fotos:
        default_storage.delete(nombre)
    return conteos
