from rest_framework.response import Response
from rest_framework.views import APIView

from apps.auditoria.services import registrar
from apps.cuentas.mixins import SinCacheMixin
from apps.cuentas.permisos import requiere

from . import services


class EstadisticasView(SinCacheMixin, APIView):
    permission_classes = [requiere("ver_estadisticas")]

    def get(self, request):
        datos = services.estadisticas(request.user.has_perm("cuentas.ver_vehiculos"))
        registrar(request, "consulta_estadisticas")
        return Response(datos)
