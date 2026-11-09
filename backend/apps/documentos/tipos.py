"""Textos compartidos por los documentos PDF."""

_TEXTOS = {"GENERAL": "Asistente general", "ESPECIAL": "Usuario especial"}


def tipo_texto(registro):
    return _TEXTOS[registro.TIPO]
