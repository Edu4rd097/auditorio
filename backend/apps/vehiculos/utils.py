import re

# Reexportados por compatibilidad: la implementacion vive en apps.comun.telefonos.
from apps.comun.telefonos import enlace_llamada, enlace_whatsapp, normalizar_telefono  # noqa: F401


def normalizar_placas(s) -> str:
    """Mayusculas y solo A-Z0-9."""
    return re.sub(r"[^A-Za-z0-9]", "", str(s or "")).upper()
