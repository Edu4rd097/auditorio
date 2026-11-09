from django.db import migrations

TODOS = (
    "ver_asientos", "ver_asistentes", "gestionar_asistentes", "ver_vehiculos",
    "ver_estadisticas", "generar_pulseras", "ver_auditoria",
)

MATRIZ = {
    "Administrador General": set(TODOS),
    "Administrador de Vehículos": {"ver_vehiculos"},
    "Administrador de Asientos y Estadísticas": {"ver_asientos", "ver_asistentes", "ver_estadisticas"},
}

NOMBRES = {
    "ver_asientos": "Ver el mapa de asientos",
    "ver_asistentes": "Ver asistentes",
    "gestionar_asistentes": "Gestionar asistentes",
    "ver_vehiculos": "Ver vehículos",
    "ver_estadisticas": "Ver estadísticas",
    "generar_pulseras": "Generar pulseras",
    "ver_auditoria": "Ver la bitácora de auditoría",
}


def crear_roles(apps, schema_editor):
    ContentType = apps.get_model("contenttypes", "ContentType")
    Permission = apps.get_model("auth", "Permission")
    Group = apps.get_model("auth", "Group")
    ct, _ = ContentType.objects.get_or_create(app_label="cuentas", model="permisosistema")
    permisos = {}
    for codename in TODOS:
        permisos[codename], _ = Permission.objects.get_or_create(
            content_type=ct, codename=codename, defaults={"name": NOMBRES[codename]})
    for nombre, codenames in MATRIZ.items():
        grupo, _ = Group.objects.get_or_create(name=nombre)
        grupo.permissions.set([permisos[c] for c in codenames])


def borrar_roles(apps, schema_editor):
    apps.get_model("auth", "Group").objects.filter(name__in=list(MATRIZ)).delete()


class Migration(migrations.Migration):
    dependencies = [
        ("cuentas", "0001_initial"),
        ("auth", "0012_alter_user_first_name_max_length"),
        ("contenttypes", "0002_remove_content_type_name"),
    ]
    operations = [migrations.RunPython(crear_roles, borrar_roles)]
