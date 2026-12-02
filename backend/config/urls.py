from django.conf import settings
from django.http import JsonResponse
from django.urls import include, path, re_path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

from config.frontend import indice_frontend


def salud(request):
    return JsonResponse({"estado": "ok"})


urlpatterns = [
    path("api/salud/", salud, name="salud"),
    path("api/esquema/", SpectacularAPIView.as_view(), name="esquema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="esquema"), name="docs"),
    # Las URLs de las apps se montan aqui bajo /api/:
    # path("api/", include("apps.<app>.urls")),
    path("api/", include("apps.catalogos.urls")),
    path("api/", include("apps.auditorio.urls")),
    path("api/", include("apps.registros.urls")),
    path("api/auth/", include("apps.cuentas.urls")),
    path("api/admin/auditoria/", include("apps.auditoria.urls")),
    path("api/admin/estadisticas/", include("apps.estadisticas.urls")),
    path("api/admin/", include("apps.registros.admin_urls")),
    path("api/admin/", include("apps.vehiculos.admin_urls")),
    path("api/admin/", include("apps.documentos.urls")),
    path("api/vehiculos/", include("apps.vehiculos.urls")),
]

if settings.SERVIR_FRONTEND:
    # Rutas del frontend (sin punto en el último segmento): las resuelve Angular.
    # Los archivos (.js, .css, íconos, manifest) los sirve WhiteNoise antes de llegar aquí.
    urlpatterns.append(
        re_path(r"^(?!api/|static/|media/)(?:[^.]*/)*[^./]*/?$", indice_frontend, name="frontend"))
