from django.db import models

from apps.auditorio.models import Asiento
from apps.catalogos.models import Estado, Pais

from .utils import clave_general


class AsistenteGeneral(models.Model):
    TIPO = "GENERAL"

    nombres = models.CharField(max_length=120)
    apellido_paterno = models.CharField(max_length=120)
    apellido_materno = models.CharField(max_length=120)
    telefono = models.CharField(max_length=16)
    pais = models.ForeignKey(Pais, on_delete=models.PROTECT)
    estado = models.ForeignKey(Estado, on_delete=models.PROTECT, null=True, blank=True)
    clave_unica = models.CharField(max_length=500, unique=True, editable=False)
    asiento = models.OneToOneField(Asiento, on_delete=models.PROTECT)
    folio = models.CharField(max_length=8, unique=True)
    token_hash = models.CharField(max_length=64, unique=True)
    es_demo = models.BooleanField(default=False)
    creado = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "asistente general"
        verbose_name_plural = "asistentes generales"

    @property
    def nombre_completo(self):
        return f"{self.nombres} {self.apellido_paterno} {self.apellido_materno}".strip()

    def save(self, *args, **kwargs):
        self.clave_unica = clave_general(
            self.nombres, self.apellido_paterno, self.apellido_materno,
            self.pais_id, self.estado_id)
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.folio} {self.nombre_completo}"


class UsuarioEspecial(models.Model):
    TIPO = "ESPECIAL"

    nombres = models.CharField(max_length=120)
    apellido_paterno = models.CharField(max_length=120)
    apellido_materno = models.CharField(max_length=120)
    correo = models.EmailField(unique=True)
    telefono = models.CharField(max_length=16)
    pais = models.ForeignKey(Pais, on_delete=models.PROTECT)
    estado = models.ForeignKey(Estado, on_delete=models.PROTECT, null=True, blank=True)
    asiento = models.OneToOneField(Asiento, on_delete=models.PROTECT)
    folio = models.CharField(max_length=8, unique=True)
    token_hash = models.CharField(max_length=64, unique=True)
    es_demo = models.BooleanField(default=False)
    creado = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "usuario especial"
        verbose_name_plural = "usuarios especiales"

    @property
    def nombre_completo(self):
        return f"{self.nombres} {self.apellido_paterno} {self.apellido_materno}".strip()

    def save(self, *args, **kwargs):
        self.correo = (self.correo or "").strip().lower()
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.folio} {self.nombre_completo}"
