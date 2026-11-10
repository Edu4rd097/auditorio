"""Utilidades compartidas de telefono (vehiculos y registros)."""
import re

from django.core.exceptions import ValidationError
from rest_framework import serializers


def normalizar_telefono(s) -> str:
    """Devuelve el telefono en formato E.164 o lanza ValidationError."""
    s = str(s or "").strip()
    mas = s.startswith("+")
    digitos = re.sub(r"[^0-9]", "", s)
    if not mas and len(digitos) == 10:
        return "+52" + digitos
    if mas and 8 <= len(digitos) <= 15:
        return "+" + digitos
    if not mas and len(digitos) == 12 and digitos.startswith("52"):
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
