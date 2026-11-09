from .models import RegistroAuditoria


def registrar(request, accion, objeto="", detalle=None):
    """Anota una accion en la bitacora. La IP sale solo de REMOTE_ADDR (no se confia en X-Forwarded-For)."""
    usuario = None
    ip = None
    if request is not None:
        u = getattr(request, "user", None)
        if u is not None and u.is_authenticated:
            usuario = u
        ip = request.META.get("REMOTE_ADDR") or None
    return RegistroAuditoria.objects.create(
        usuario=usuario, accion=accion, objeto=str(objeto or ""), ip=ip, detalle=detalle or {})
