from django.db import migrations, models


class Migration(migrations.Migration):
    initial = True
    dependencies = []
    operations = [
        migrations.CreateModel(
            name="PermisoSistema",
            fields=[("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID"))],
            options={
                "managed": False,
                "default_permissions": (),
                "permissions": [
                    ("ver_asientos", "Ver el mapa de asientos"),
                    ("ver_asistentes", "Ver asistentes"),
                    ("gestionar_asistentes", "Gestionar asistentes"),
                    ("ver_vehiculos", "Ver vehículos"),
                    ("ver_estadisticas", "Ver estadísticas"),
                    ("generar_pulseras", "Generar pulseras"),
                    ("ver_auditoria", "Ver la bitácora de auditoría"),
                ],
            },
        ),
    ]
