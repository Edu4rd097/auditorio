from django.core.exceptions import ValidationError as ErrorDjango
from rest_framework import serializers

from apps.catalogos.models import ISO_MEXICO, Estado, Pais
from apps.comun.telefonos import normalizar_telefono


def validar_estado(pais, estado):
    """Regla de procedencia compartida: Mexico exige estado de ese pais; otro pais no lleva estado."""
    if pais.iso2 == ISO_MEXICO:
        if estado is None:
            raise serializers.ValidationError({"estado": "Selecciona tu estado."})
        if estado.pais_id != pais.pk:
            raise serializers.ValidationError({"estado": "El estado no pertenece al país."})
    elif estado is not None:
        raise serializers.ValidationError({"estado": "Solo aplica para personas de México."})


class TelefonoMixin:
    def validate_telefono(self, valor):
        try:
            return normalizar_telefono(valor)
        except ErrorDjango:
            raise serializers.ValidationError("Teléfono inválido")


class RegistroGeneralSerializer(TelefonoMixin, serializers.Serializer):
    nombres = serializers.CharField(max_length=120, trim_whitespace=True)
    apellido_paterno = serializers.CharField(max_length=120, trim_whitespace=True)
    apellido_materno = serializers.CharField(max_length=120, trim_whitespace=True)
    telefono = serializers.CharField(max_length=32)
    pais = serializers.PrimaryKeyRelatedField(queryset=Pais.objects.all())
    estado = serializers.PrimaryKeyRelatedField(queryset=Estado.objects.all(), required=False,
                                                allow_null=True)

    def validate(self, datos):
        estado = datos.get("estado")
        validar_estado(datos["pais"], estado)
        datos["estado"] = estado
        return datos


class RegistroEspecialSerializer(TelefonoMixin, serializers.Serializer):
    nombre_completo = serializers.CharField(max_length=160, trim_whitespace=True)
    correo = serializers.EmailField(max_length=254)
    telefono = serializers.CharField(max_length=32)
    pais = serializers.PrimaryKeyRelatedField(queryset=Pais.objects.all())
    estado = serializers.PrimaryKeyRelatedField(queryset=Estado.objects.all(), required=False,
                                                allow_null=True)

    def validate(self, datos):
        estado = datos.get("estado")
        validar_estado(datos["pais"], estado)
        datos["estado"] = estado
        return datos
