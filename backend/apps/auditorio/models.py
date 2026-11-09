from django.db import models

BLOQUES = "ABCDE"
FILAS = 25
SILLAS_POR_BLOQUE = 9
FILAS_ESPECIALES = 3


class Asiento(models.Model):
    class Tipo(models.TextChoices):
        ESPECIAL = "ESPECIAL", "Especial"
        GENERAL = "GENERAL", "General"

    numero = models.PositiveSmallIntegerField(unique=True)
    etiqueta = models.CharField(max_length=8)
    fila = models.PositiveSmallIntegerField()
    bloque = models.CharField(max_length=1)
    posicion = models.PositiveSmallIntegerField()
    tipo = models.CharField(max_length=10, choices=Tipo.choices)

    class Meta:
        ordering = ["numero"]

    def __str__(self):
        return self.etiqueta
