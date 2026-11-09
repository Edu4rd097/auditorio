import os
from getpass import getpass

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError

from apps.cuentas.permisos import ROLES


class Command(BaseCommand):
    help = "Crea un usuario administrador con un rol. La contrasena se pide por consola."

    def add_arguments(self, parser):
        parser.add_argument("--usuario", required=True)
        parser.add_argument("--rol", required=True, choices=sorted(ROLES))

    def handle(self, *args, usuario, rol, **opciones):
        User = get_user_model()
        if User.objects.filter(username=usuario).exists():
            raise CommandError(f"El usuario '{usuario}' ya existe.")
        contrasena = os.environ.get("AUDITORIO_ADMIN_PASSWORD")
        if not contrasena:
            contrasena = getpass("Contraseña: ")
            if contrasena != getpass("Repita la contraseña: "):
                raise CommandError("Las contraseñas no coinciden.")
        try:
            validate_password(contrasena, user=User(username=usuario))
        except ValidationError as e:
            raise CommandError("; ".join(e.messages))
        grupo = Group.objects.get(name=ROLES[rol])
        user = User.objects.create_user(username=usuario, password=contrasena, is_staff=False)
        user.groups.add(grupo)
        self.stdout.write(self.style.SUCCESS(f"Usuario '{usuario}' creado con el rol {grupo.name}."))
