import re

from django.core.exceptions import ValidationError


def normalizar_placas(s) -> str:
    """Mayusculas y solo A-Z0-9."""
    return re.sub(r"[^A-Za-z0-9]", "", str(s or "")).upper()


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
