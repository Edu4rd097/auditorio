import io
import os
import random
import secrets
from datetime import date

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from PIL import Image, ImageDraw, ImageFont

from apps.auditoria.services import registrar
from apps.auditorio.models import Asiento
from apps.catalogos.models import Estado, Municipio, Pais
from apps.cuentas.permisos import ROLES
from apps.demo import datos
from apps.demo.servicios import USUARIOS_DEMO, borrar_demo, hay_datos_demo
from apps.registros.models import AsistenteGeneral, UsuarioEspecial
from apps.registros.utils import clave_general, nuevo_folio, nuevo_token
from apps.vehiculos.models import Vehiculo

ROL_DEMO = {"demo_general": "general", "demo_vehiculos": "vehiculos", "demo_asientos": "asientos"}
assert tuple(ROL_DEMO) == USUARIOS_DEMO


def _fuente(tamano):
    try:
        return ImageFont.load_default(size=tamano)
    except TypeError:
        return ImageFont.load_default()


def _foto_placeholder(placas) -> bytes:
    img = Image.new("RGB", (640, 400), (225, 225, 225))
    d = ImageDraw.Draw(img)
    for texto, tamano, y in (("DEMO", 96, 110), (placas, 48, 250)):
        fuente = _fuente(tamano)
        caja = d.textbbox((0, 0), texto, font=fuente)
        d.text(((640 - (caja[2] - caja[0])) / 2 - caja[0], y), texto, fill=(110, 110, 110), font=fuente)
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=80)
    return buf.getvalue()


class Command(BaseCommand):
    help = "Carga datos de demostración: llena los asientos libres y crea vehículos y admins demo."

    def add_arguments(self, parser):
        parser.add_argument("--vehiculos", type=int, default=150)
        parser.add_argument("--semilla", type=int, default=2026)
        parser.add_argument("--reiniciar", action="store_true",
                            help="Borra antes los datos demo existentes.")
        parser.add_argument("--forzar", action="store_true",
                            help="Permite cargar la demo aunque DEBUG esté desactivado.")
        parser.add_argument("--credenciales", default=str(settings.BASE_DIR / ".demo-credenciales.txt"),
                            help="Archivo donde se escriben las credenciales demo.")

    def handle(self, *args, vehiculos, semilla, reiniciar, forzar, credenciales, **opciones):
        if vehiculos < 0:
            raise CommandError("--vehiculos no puede ser negativo.")
        if not settings.DEBUG and not forzar:
            raise CommandError("DEBUG está desactivado; use --forzar para cargar los datos demo.")
        if hay_datos_demo():
            if not reiniciar:
                raise CommandError("Ya hay datos de demostración. Use --reiniciar para reemplazarlos.")
            borrar_demo()
        self.rng = random.Random(semilla)
        self._cargar_catalogos()
        self.fotos_guardadas = []
        try:
            with transaction.atomic():
                especiales = self._especiales()
                generales = self._generales()
                n_vehiculos = self._vehiculos(vehiculos)
                claves = self._admins()
                registrar(None, "demo_cargar", detalle={
                    "generales": generales, "especiales": especiales, "vehiculos": n_vehiculos,
                    "semilla": semilla})
        except BaseException:
            for nombre in self.fotos_guardadas:
                default_storage.delete(nombre)
            raise
        self._credenciales(claves, credenciales)
        self.stdout.write(self.style.SUCCESS(
            f"Demo cargada: {generales} generales, {especiales} especiales, {n_vehiculos} vehículos."))

    # --- catalogos y utilidades ---
    def _cargar_catalogos(self):
        self.mx = Pais.objects.get(iso2="MX")
        self.estados = list(Estado.objects.filter(pais=self.mx).order_by("pk"))
        self.municipios = {}
        for m in Municipio.objects.order_by("pk"):
            self.municipios.setdefault(m.estado_id, []).append(m)
        self.extranjeros = [Pais.objects.get(iso2=i) for i in datos.PAISES_EXTRANJEROS]
        self.folios = (set(AsistenteGeneral.objects.values_list("folio", flat=True))
                       | set(UsuarioEspecial.objects.values_list("folio", flat=True)))

    def _procedencia(self, con_municipio):
        """Devuelve (pais, estado, municipio) con 70 % Mexico y 30 % en 12 paises."""
        if self.rng.random() < datos.PORCENTAJE_MEXICO:
            estado = self.rng.choice(self.estados)
            municipio = self.rng.choice(self.municipios[estado.pk]) \
                if con_municipio and self.municipios.get(estado.pk) else None
            return self.mx, estado, municipio
        return self.rng.choice(self.extranjeros), None, None

    def _folio(self, prefijo):
        while True:
            folio = nuevo_folio(prefijo)
            if folio not in self.folios:
                self.folios.add(folio)
                return folio

    def _asientos_libres(self, tipo):
        ocupados = set(AsistenteGeneral.objects.values_list("asiento_id", flat=True)) \
            | set(UsuarioEspecial.objects.values_list("asiento_id", flat=True))
        return [a for a in Asiento.objects.filter(tipo=tipo).order_by("numero") if a.pk not in ocupados]

    # --- registros ---
    def _especiales(self):
        filas = []
        for n, asiento in enumerate(self._asientos_libres(Asiento.Tipo.ESPECIAL), start=1):
            pais, estado, _ = self._procedencia(False)
            nombre = " ".join([self.rng.choice(datos.NOMBRES), self.rng.choice(datos.APELLIDOS),
                               self.rng.choice(datos.APELLIDOS)])
            filas.append(UsuarioEspecial(
                nombre_completo=nombre, correo=f"demo.{n}@ejemplo.test".lower(), pais=pais,
                estado=estado, asiento=asiento, folio=self._folio("E"),
                token_hash=nuevo_token()[1], es_demo=True))
        UsuarioEspecial.objects.bulk_create(filas, batch_size=500)
        return len(filas)

    def _generales(self):
        usadas = set(AsistenteGeneral.objects.values_list("clave_unica", flat=True))
        filas = []
        for asiento in self._asientos_libres(Asiento.Tipo.GENERAL):
            while True:
                pais, estado, municipio = self._procedencia(True)
                nombres = self.rng.choice(datos.NOMBRES)
                if self.rng.random() < 0.3:
                    nombres += " " + self.rng.choice(datos.NOMBRES)
                pat, mat = self.rng.choice(datos.APELLIDOS), self.rng.choice(datos.APELLIDOS)
                clave = clave_general(nombres, pat, mat, pais.pk,
                                      estado.pk if estado else None,
                                      municipio.pk if municipio else None)
                if clave not in usadas:
                    usadas.add(clave)
                    break
            filas.append(AsistenteGeneral(
                nombres=nombres, apellido_paterno=pat, apellido_materno=mat, pais=pais,
                estado=estado, municipio=municipio, clave_unica=clave, asiento=asiento,
                folio=self._folio("G"), token_hash=nuevo_token()[1], es_demo=True))
        AsistenteGeneral.objects.bulk_create(filas, batch_size=500)
        return len(filas)

    def _vehiculos(self, cantidad):
        placas_usadas = set(Vehiculo.objects.values_list("placas", flat=True))
        marcas = list(datos.MARCAS)
        anio_max = date.today().year
        for _ in range(cantidad):
            while True:
                placas = "".join(self.rng.choice(datos.LETRAS) for _ in range(3)) \
                    + f"{self.rng.randrange(10000):04d}"
                if placas not in placas_usadas:
                    placas_usadas.add(placas)
                    break
            marca = self.rng.choice(marcas)
            propietario = " ".join([self.rng.choice(datos.NOMBRES), self.rng.choice(datos.APELLIDOS),
                                    self.rng.choice(datos.APELLIDOS)])
            v = Vehiculo(propietario=propietario, marca=marca,
                         modelo=self.rng.choice(datos.MARCAS[marca]),
                         anio=self.rng.randint(2008, anio_max), placas=placas,
                         telefono="+5281" + f"{self.rng.randrange(10**8):08d}", es_demo=True)
            v.foto.save(f"{placas}.jpg", ContentFile(_foto_placeholder(placas)), save=False)
            self.fotos_guardadas.append(v.foto.name)
            v.save()
        return cantidad

    # --- cuentas ---
    def _admins(self):
        User = get_user_model()
        claves = []
        for usuario, rol in ROL_DEMO.items():
            clave = secrets.token_urlsafe(12)
            user = User.objects.create_user(username=usuario, password=clave)
            user.groups.add(Group.objects.get(name=ROLES[rol]))
            claves.append((usuario, ROLES[rol], clave))
        return claves

    def _credenciales(self, claves, ruta):
        bloque = "CREDENCIALES DE DEMOSTRACIÓN (se muestran una sola vez)\n\n" + "\n".join(
            f"Usuario: {u}\nRol: {r}\nContraseña: {c}\n" for u, r, c in claves)
        self.stdout.write(bloque)
        try:
            fd = os.open(ruta, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
            with os.fdopen(fd, "w", encoding="utf-8") as f:
                f.write(bloque)
        except OSError as e:
            raise CommandError(f"No se pudo escribir el archivo de credenciales ({e}). "
                               "Las credenciales se mostraron arriba.")
        self.stdout.write(f"Guardadas en {ruta}")
