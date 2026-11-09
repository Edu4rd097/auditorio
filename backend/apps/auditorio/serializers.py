from rest_framework import serializers

from .models import Asiento


def datos_asiento(asiento):
    """Datos publicos minimos de un asiento (sin ocupacion ni identificadores internos)."""
    return {
        "etiqueta": asiento.etiqueta,
        "numero": asiento.numero,
        "fila": asiento.fila,
        "bloque": asiento.bloque,
        "posicion": asiento.posicion,
    }


class AsientoPlanoSerializer(serializers.ModelSerializer):
    class Meta:
        model = Asiento
        fields = ["numero", "etiqueta", "fila", "bloque", "posicion", "tipo"]
