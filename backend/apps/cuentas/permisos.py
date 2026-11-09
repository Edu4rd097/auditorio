from django.core.exceptions import ImproperlyConfigured
from rest_framework.permissions import BasePermission

TODOS = (
    "ver_asientos", "ver_asistentes", "gestionar_asistentes", "ver_vehiculos",
    "ver_estadisticas", "generar_pulseras", "ver_auditoria",
)

ROLES = {
    "general": "Administrador General",
    "vehiculos": "Administrador de Vehículos",
    "asientos": "Administrador de Asientos y Estadísticas",
}

MATRIZ = {
    "Administrador General": set(TODOS),
    "Administrador de Vehículos": {"ver_vehiculos"},
    "Administrador de Asientos y Estadísticas": {"ver_asientos", "ver_asistentes", "ver_estadisticas"},
}


def requiere(*codenames):
    """Devuelve una clase de permiso DRF que exige todos los permisos cuentas.<codename>."""
    if not codenames or any(c not in TODOS for c in codenames):
        raise ImproperlyConfigured(f"requiere() recibio codenames invalidos: {codenames!r}")
    completos = [f"cuentas.{c}" for c in codenames]

    class Requiere(BasePermission):
        message = "No tiene permiso para realizar esta acción."

        def has_permission(self, request, view):
            u = request.user
            return bool(u and u.is_authenticated and u.is_active and u.has_perms(completos))

    return Requiere
