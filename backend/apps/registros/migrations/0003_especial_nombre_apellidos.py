from django.db import migrations, models


def separar(nombre_completo):
    """'Laura Ríos Garza' -> ('Laura', 'Ríos', 'Garza'): las dos últimas palabras son apellidos."""
    partes = (nombre_completo or "").split()
    if len(partes) >= 3:
        return " ".join(partes[:-2]), partes[-2], partes[-1]
    if len(partes) == 2:
        return partes[0], partes[1], ""
    return " ".join(partes), "", ""


def adelante(apps, schema_editor):
    UsuarioEspecial = apps.get_model("registros", "UsuarioEspecial")
    for u in UsuarioEspecial.objects.all().only("id", "nombre_completo"):
        u.nombres, u.apellido_paterno, u.apellido_materno = separar(u.nombre_completo)
        u.save(update_fields=["nombres", "apellido_paterno", "apellido_materno"])


def atras(apps, schema_editor):
    UsuarioEspecial = apps.get_model("registros", "UsuarioEspecial")
    for u in UsuarioEspecial.objects.all():
        u.nombre_completo = " ".join(
            p for p in (u.nombres, u.apellido_paterno, u.apellido_materno) if p)
        u.save(update_fields=["nombre_completo"])


class Migration(migrations.Migration):
    dependencies = [("registros", "0002_quitar_municipio_agregar_telefono")]

    operations = [
        migrations.AddField(
            model_name="usuarioespecial", name="nombres",
            field=models.CharField(default="", max_length=120), preserve_default=False),
        migrations.AddField(
            model_name="usuarioespecial", name="apellido_paterno",
            field=models.CharField(default="", max_length=120), preserve_default=False),
        migrations.AddField(
            model_name="usuarioespecial", name="apellido_materno",
            field=models.CharField(default="", max_length=120), preserve_default=False),
        migrations.AlterField(
            model_name="usuarioespecial", name="nombre_completo",
            field=models.CharField(blank=True, default="", max_length=300)),
        migrations.RunPython(adelante, atras),
        migrations.RemoveField(model_name="usuarioespecial", name="nombre_completo"),
    ]
