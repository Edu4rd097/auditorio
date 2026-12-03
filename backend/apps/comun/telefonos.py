"""Utilidades compartidas de telefono (vehiculos y registros)."""
import re

from django.core.exceptions import ValidationError
from rest_framework import serializers


# Norma internacional E.164: maximo 15 digitos contando la lada del pais. Los numeros
# completos mas cortos que existen (algunas islas del Pacifico y del Atlantico) tienen 7.
MIN_DIGITOS = 7
MAX_DIGITOS = 15
_SEPARADORES = re.compile(r"[\s\-.()/]")
_E164 = re.compile(r"[1-9][0-9]{%d,%d}" % (MIN_DIGITOS - 1, MAX_DIGITOS - 1))


def normalizar_telefono(s) -> str:
    """Devuelve el telefono en formato E.164 (+ y de 7 a 15 digitos) o lanza ValidationError.

    Se ignoran espacios, guiones, puntos, diagonales y parentesis.
    - Con lada de pais: empezando con + o con 00 (por ejemplo +1 555 123 4567 o 0034 600 123 456).
    - 10 digitos sin lada: se toma como numero de Mexico (+52).
    - 11 a 15 digitos sin + ni 00: se entiende que ya incluyen la lada del pais.
    """
    s = _SEPARADORES.sub("", str(s or "").strip())
    if s.startswith("+"):
        digitos = s[1:]
    elif s.startswith("00"):
        digitos = s[2:]
    elif len(s) == 10:
        digitos = "52" + s
    elif len(s) > 10:
        digitos = s
    else:
        digitos = ""
    if _E164.fullmatch(digitos):
        return "+" + digitos
    raise ValidationError("Teléfono inválido")


def enlace_whatsapp(tel) -> str:
    return "https://wa.me/" + re.sub(r"[^0-9]", "", str(tel))


def enlace_llamada(tel) -> str:
    return "tel:" + str(tel)


class TelefonoMixin:
    """Para serializers con un campo `telefono`: devuelve E.164 o error de campo."""

    def validate_telefono(self, valor):
        try:
            return normalizar_telefono(valor)
        except ValidationError:
            raise serializers.ValidationError("Teléfono inválido")
