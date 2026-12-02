from django.conf import settings
from django.http import FileResponse, Http404


def indice_frontend(request):
    """Devuelve index.html de la PWA para cualquier ruta del frontend (/, /admin/mapa, ...).

    Angular resuelve la ruta en el navegador. index.html nunca se guarda en caché para que
    una nueva versión llegue en cuanto se publique.
    """
    dist = settings.FRONTEND_DIST
    indice = dist / "index.html" if dist else None
    if not indice or not indice.is_file():
        raise Http404("Frontend no compilado")
    respuesta = FileResponse(open(indice, "rb"), content_type="text/html; charset=utf-8")
    respuesta["Cache-Control"] = "no-cache"
    return respuesta
