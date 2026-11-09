from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView


def salud(request):
    return JsonResponse({"estado": "ok"})


urlpatterns = [
    path("admin/", admin.site.urls),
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
