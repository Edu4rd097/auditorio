import mimetypes
import os

from django.db.models import Q
from django.http import FileResponse, JsonResponse
from rest_framework.generics import ListAPIView
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.auditoria.services import registrar
from apps.comun.telefonos import enlace_llamada, enlace_whatsapp
from apps.cuentas.mixins import SinCacheMixin
from apps.cuentas.permisos import requiere

from apps.registros.relaciones import asistentes_por_telefono, puede

from .models import Vehiculo
from .utils import normalizar_placas

TIPOS = {".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp"}


class Paginacion(PageNumberPagination):
    page_size = 30
    page_query_param = "pagina"

    def get_paginated_response(self, data):
        return Response({
            "count": self.page.paginator.count,
            "next": self.get_next_link(),
            "previous": self.get_previous_link(),
            "resultados": data,
        })


def _fila(v, asistentes=None):
    return {
        "asistentes": None if asistentes is None else asistentes.get(v.telefono, []),
        "id": v.id, "propietario": v.propietario, "marca": v.marca, "modelo": v.modelo,
        "anio": v.anio, "placas": v.placas, "telefono": v.telefono,
        "whatsapp": enlace_whatsapp(v.telefono), "llamada": enlace_llamada(v.telefono),
        "foto_url": f"/api/admin/vehiculos/{v.id}/foto/", "creado": v.creado,
    }


class VehiculosAdminView(SinCacheMixin, ListAPIView):
    permission_classes = [requiere("ver_vehiculos")]
    pagination_class = Paginacion

    def get_queryset(self):
        q = (self.request.query_params.get("q") or "").strip()
        qs = Vehiculo.objects.all()
        if q:
            filtro = Q(propietario__icontains=q)
            placas = normalizar_placas(q)
            if placas:
                filtro |= Q(placas__contains=placas)
            qs = qs.filter(filtro)
        return qs.order_by("-creado", "-id")

    def list(self, request, *args, **kwargs):
        q = (request.query_params.get("q") or "").strip()
        registrar(request, "consulta_vehiculos", detalle={"q": q[:100]})
        pagina = self.paginate_queryset(self.get_queryset())
        asistentes = (asistentes_por_telefono(v.telefono for v in pagina)
                      if puede(request.user, "ver_asistentes") else None)
        return self.get_paginated_response([_fila(v, asistentes) for v in pagina])


class VehiculoFotoView(SinCacheMixin, APIView):
    permission_classes = [requiere("ver_vehiculos")]

    def get(self, request, id):
        no_encontrado = JsonResponse({"detalle": "No encontrado"}, status=404)
        try:
            v = Vehiculo.objects.get(pk=id)
            archivo = v.foto.open("rb")
        except (Vehiculo.DoesNotExist, FileNotFoundError, ValueError):
            return no_encontrado
        ext = os.path.splitext(v.foto.name)[1].lower()
        tipo = TIPOS.get(ext) or mimetypes.guess_type(v.foto.name)[0] or "application/octet-stream"
        r = FileResponse(archivo, content_type=tipo)
        r["Content-Disposition"] = "inline"
        r["X-Content-Type-Options"] = "nosniff"
        return r
