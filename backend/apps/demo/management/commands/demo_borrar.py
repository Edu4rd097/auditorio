from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from apps.auditoria.services import registrar
from apps.demo.servicios import borrar_demo


class Command(BaseCommand):
    help = "Elimina solo los datos de demostración (es_demo), sus fotos y los admins demo_*."

    def add_arguments(self, parser):
        parser.add_argument("--forzar", action="store_true",
                            help="Permite borrar aunque DEBUG esté desactivado.")

    def handle(self, *args, forzar=False, **opciones):
        if not settings.DEBUG and not forzar:
            raise CommandError("DEBUG está desactivado; use --forzar para borrar los datos demo.")
        conteos = borrar_demo()
        registrar(None, "demo_borrar", detalle=conteos)
        self.stdout.write(self.style.SUCCESS(f"Datos demo eliminados: {conteos}"))
