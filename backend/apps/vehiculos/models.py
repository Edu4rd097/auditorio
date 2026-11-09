import os
import uuid

from django.db import models

EXTENSIONES = {".jpg", ".png", ".webp"}


def ruta_foto(instance, filename):
    """Nombre aleatorio; la extension viene del formato verificado, no del cliente."""
    ext = os.path.splitext(filename)[1].lower()
    if ext not in EXTENSIONES:
        ext = ".jpg"
    return f"vehiculos/{uuid.uuid4().hex}{ext}"


class Vehiculo(models.Model):
    propietario = models.CharField(max_length=160)
    marca = models.CharField(max_length=60)
    modelo = models.CharField(max_length=60)
    anio = models.PositiveSmallIntegerField()
    placas = models.CharField(max_length=15, unique=True)
    foto = models.ImageField(upload_to=ruta_foto)
    telefono = models.CharField(max_length=16)
    es_demo = models.BooleanField(default=False)
    creado = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["id"]

    def __str__(self):
        return f"{self.marca} {self.modelo} ({self.placas})"
