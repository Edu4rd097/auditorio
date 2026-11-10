from rest_framework import serializers
from rest_framework.authentication import SessionAuthentication
from rest_framework.generics import ListAPIView
from rest_framework.pagination import PageNumberPagination

from apps.cuentas.mixins import SinCacheMixin
from apps.cuentas.permisos import requiere

from .models import RegistroAuditoria


class Paginacion(PageNumberPagination):
    page_size = 50


class RegistroAuditoriaSerializer(serializers.ModelSerializer):
    usuario = serializers.SerializerMethodField()

    def get_usuario(self, obj) -> str | None:
        return obj.usuario.get_username() if obj.usuario_id else None

    class Meta:
        model = RegistroAuditoria
        fields = ["id", "usuario", "accion", "objeto", "ip", "detalle", "fecha"]


class AuditoriaListView(SinCacheMixin, ListAPIView):
    authentication_classes = [SessionAuthentication]
    permission_classes = [requiere("ver_auditoria")]
    serializer_class = RegistroAuditoriaSerializer
    pagination_class = Paginacion
    queryset = RegistroAuditoria.objects.select_related("usuario").order_by("-fecha", "-id")
