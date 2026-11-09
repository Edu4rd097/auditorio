from django.db import models


class PermisoSistema(models.Model):
    """Modelo sin tabla: solo ancla los permisos del sistema (cuentas.<codename>)."""

    class Meta:
        managed = False
        default_permissions = ()
        permissions = [
            ("ver_asientos", "Ver el mapa de asientos"),
            ("ver_asistentes", "Ver asistentes"),
            ("gestionar_asistentes", "Gestionar asistentes"),
            ("ver_vehiculos", "Ver vehículos"),
            ("ver_estadisticas", "Ver estadísticas"),
            ("generar_pulseras", "Generar pulseras"),
            ("ver_auditoria", "Ver la bitácora de auditoría"),
        ]
