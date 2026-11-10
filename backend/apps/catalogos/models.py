from django.db import models

ISO_MEXICO = "MX"


class Pais(models.Model):
    nombre = models.CharField(max_length=120)
    iso2 = models.CharField(max_length=2, unique=True)

    class Meta:
        ordering = ["nombre"]
        verbose_name = "país"
        verbose_name_plural = "países"

    def __str__(self):
        return self.nombre


class Estado(models.Model):
    nombre = models.CharField(max_length=120)
    clave_inegi = models.CharField(max_length=2, unique=True)
    pais = models.ForeignKey(Pais, on_delete=models.PROTECT, related_name="estados")

    class Meta:
        ordering = ["clave_inegi"]

    def __str__(self):
        return self.nombre
