from datetime import date

from django.core.exceptions import ValidationError as ErrorDjango
from PIL import Image
from rest_framework import serializers

from .utils import normalizar_placas, normalizar_telefono

MAX_FOTO = 5 * 1024 * 1024
FORMATOS = {"JPEG": ".jpg", "PNG": ".png", "WEBP": ".webp"}
MSG_FOTO = "La foto debe ser una imagen JPEG, PNG o WEBP válida."


class VehiculoSerializer(serializers.Serializer):
    propietario = serializers.CharField(max_length=160)
    marca = serializers.CharField(max_length=60)
    modelo = serializers.CharField(max_length=60)
    anio = serializers.IntegerField()
    placas = serializers.CharField(max_length=40)
    foto = serializers.FileField()
    telefono = serializers.CharField(max_length=40)

    def validate_anio(self, valor):
        if not 1950 <= valor <= date.today().year + 1:
            raise serializers.ValidationError(
                f"El año debe estar entre 1950 y {date.today().year + 1}.")
        return valor

    def validate_placas(self, valor):
        norm = normalizar_placas(valor)
        if not 5 <= len(norm) <= 10:
            raise serializers.ValidationError("Las placas deben tener de 5 a 10 caracteres.")
        return norm

    def validate_telefono(self, valor):
        try:
            return normalizar_telefono(valor)
        except ErrorDjango:
            raise serializers.ValidationError("Teléfono inválido")

    def validate_foto(self, archivo):
        if archivo.size > MAX_FOTO:
            raise serializers.ValidationError("La foto no debe pesar más de 5 MB.")
        try:
            archivo.seek(0)
            imagen = Image.open(archivo)
            formato = imagen.format
            imagen.verify()
        except Exception:
            raise serializers.ValidationError(MSG_FOTO)
        if formato not in FORMATOS:
            raise serializers.ValidationError(MSG_FOTO)
        archivo.seek(0)
        archivo.name = "foto" + FORMATOS[formato]
        return archivo
