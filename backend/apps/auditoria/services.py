from rest_framework.throttling import BaseThrottle

from .models import RegistroAuditoria


def registrar(request, accion, objeto="", detalle=None):
    """Anota una accion en la bitacora. La IP respeta NUM_PROXIES igual que los throttles de DRF."""
    usuario = None
    ip = None
    if request is not None:
        u = getattr(request, "user", None)
        if u is not None and u.is_authenticated:
            usuario = u
        ip = BaseThrottle().get_ident(request) or None
    return RegistroAuditoria.objects.create(
        usuario=usuario, accion=accion, objeto=str(objeto or ""), ip=ip, detalle=detalle or {})
