"""Asignacion automatica de asientos y alta de registros."""
from django.db import IntegrityError, connection, transaction

from apps.auditorio.models import Asiento

from .models import AsistenteGeneral, UsuarioEspecial
from .utils import clave_general, nuevo_folio, nuevo_token

MAX_INTENTOS = 5

__all__ = ["CupoLleno", "RegistroDuplicado", "AsignacionOcupada", "registrar_general", "registrar_especial", "primer_libre"]


class CupoLleno(Exception):
    """No quedan asientos libres del tipo solicitado."""


class RegistroDuplicado(Exception):
    """Ya existe un registro con la misma identidad (clave unica o correo)."""


class AsignacionOcupada(Exception):
    """Los asientos candidatos fueron tomados por otros registros tras varios reintentos."""


def primer_libre(tipo):
    """Asiento de menor numero del tipo que no este asignado a ningun registro."""
    qs = Asiento.objects.filter(tipo=tipo, asistentegeneral__isnull=True,
                                usuarioespecial__isnull=True).order_by("numero")
    if connection.vendor == "postgresql":
        qs = qs.select_for_update(skip_locked=True, of=("self",))
    return qs.first()


def _clave_general(datos):
    estado, municipio = datos.get("estado"), datos.get("municipio")
    return clave_general(datos["nombres"], datos["apellido_paterno"], datos["apellido_materno"],
                         datos["pais"].pk, estado.pk if estado else None,
                         municipio.pk if municipio else None)


def _correo(datos):
    return (datos.get("correo") or "").strip().lower()


def _es_duplicado_general(datos):
    return AsistenteGeneral.objects.filter(clave_unica=_clave_general(datos)).exists()


def _es_duplicado_especial(datos):
    return UsuarioEspecial.objects.filter(correo=_correo(datos)).exists()


def _asiento_ocupado(asiento):
    return (AsistenteGeneral.objects.filter(asiento=asiento).exists()
            or UsuarioEspecial.objects.filter(asiento=asiento).exists())


def _registrar(modelo, tipo, prefijo, datos, es_demo, es_duplicado):
    datos = dict(datos)
    # La revision de duplicados va antes de tomar asiento: un duplicado no consume lugar.
    if es_duplicado(datos):
        raise RegistroDuplicado()
    claro, hash_ = nuevo_token()
    folio = nuevo_folio(prefijo)
    with transaction.atomic():
        for _ in range(MAX_INTENTOS):
            asiento = primer_libre(tipo)
            if asiento is None:
                raise CupoLleno()
            try:
                with transaction.atomic():  # savepoint: un intento fallido no rompe la transaccion externa
                    registro = modelo.objects.create(
                        **datos, asiento=asiento, folio=folio, token_hash=hash_, es_demo=es_demo)
                return registro, claro
            except IntegrityError:
                # Se identifica la restriccion con consultas, no leyendo el mensaje del motor.
                if es_duplicado(datos):
                    raise RegistroDuplicado()
                if modelo.objects.filter(folio=folio).exists():
                    folio = nuevo_folio(prefijo)
                elif modelo.objects.filter(token_hash=hash_).exists():
                    claro, hash_ = nuevo_token()
                elif _asiento_ocupado(asiento):
                    pass  # otro registro gano el asiento; se reintenta con el siguiente libre
                else:
                    raise
    raise AsignacionOcupada()


def registrar_general(datos, es_demo=False):
    return _registrar(AsistenteGeneral, Asiento.Tipo.GENERAL, "G", datos, es_demo,
                      _es_duplicado_general)


def registrar_especial(datos, es_demo=False):
    return _registrar(UsuarioEspecial, Asiento.Tipo.ESPECIAL, "E", datos, es_demo,
                      _es_duplicado_especial)
