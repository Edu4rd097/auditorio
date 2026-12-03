from django.conf import settings
from django.db.models import Q
from django.http import Http404
from rest_framework.generics import ListAPIView
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.auditoria.services import registrar
from apps.auditorio.models import Asiento
from apps.cuentas.mixins import SinCacheMixin
from apps.cuentas.permisos import requiere

from .models import AsistenteGeneral, UsuarioEspecial
from .relaciones import puede, vehiculos_por_telefono
from .utils import nuevo_token


def _nombre(obj):
    return obj.nombre if obj is not None else None


class AsientosAdminView(SinCacheMixin, APIView):
    permission_classes = [requiere("ver_asientos")]

    def get(self, request):
        registrar(request, "consulta_asientos", detalle={"tipo": "asientos", "q": ""})
        asientos = list(Asiento.objects.select_related("asistentegeneral", "usuarioespecial").order_by("numero"))
        registros = {a.pk: getattr(a, "asistentegeneral", None) or getattr(a, "usuarioespecial", None)
                     for a in asientos}
        ver_vehiculos = puede(request.user, "ver_vehiculos")
        vehiculos = vehiculos_por_telefono(r.telefono for r in registros.values() if r) if ver_vehiculos else {}
        datos = []
        for a in asientos:
            registro = registros[a.pk]
            datos.append({
                "numero": a.numero, "etiqueta": a.etiqueta, "fila": a.fila,
                "bloque": a.bloque, "posicion": a.posicion, "tipo": a.tipo,
                "ocupado": registro is not None,
                "registro": None if registro is None else {
                    "nombre_completo": registro.nombre_completo,
                    "folio": registro.folio,
                    "tipo": registro.TIPO,
                    "telefono": registro.telefono,
                    "vehiculos": vehiculos.get(registro.telefono, []) if ver_vehiculos else None,
                },
            })
        return Response(datos)


class Paginacion(PageNumberPagination):
    page_size = 50
    page_query_param = "pagina"


class RegistrosListaBase(SinCacheMixin, ListAPIView):
    permission_classes = [requiere("ver_asistentes")]
    pagination_class = Paginacion
    modelo = None
    tipo = ""
    campos_texto = ()

    def get_queryset(self):
        q = (self.request.query_params.get("q") or "").strip()
        qs = self.modelo.objects.select_related("asiento", "pais", "estado")
        if q:
            for termino in q.split():
                filtro = Q(folio__icontains=termino) | Q(asiento__etiqueta__iexact=termino)
                for campo in self.campos_texto:
                    filtro |= Q(**{f"{campo}__icontains": termino})
                qs = qs.filter(filtro)
        return qs.order_by("asiento__numero")

    def list(self, request, *args, **kwargs):
        registrar(request, "consulta_registros",
                  detalle={"tipo": self.tipo, "q": request.query_params.get("q", "")[:100]})
        pagina = self.paginate_queryset(self.get_queryset())
        self.ver_vehiculos = puede(request.user, "ver_vehiculos")
        self.vehiculos = vehiculos_por_telefono(r.telefono for r in pagina) if self.ver_vehiculos else {}
        return self.get_paginated_response([self.fila(r) for r in pagina])

    def fila(self, r):
        ver = getattr(self, "ver_vehiculos", False)
        return {
            "id": r.id, "nombre_completo": r.nombre_completo, "asiento": r.asiento.etiqueta,
            "asiento_numero": r.asiento.numero,
            "vehiculos": self.vehiculos.get(r.telefono, []) if ver else None,
            "folio": r.folio, "telefono": r.telefono, "pais": _nombre(r.pais),
            "estado": _nombre(r.estado), "creado": r.creado,
        }


class GeneralesListView(RegistrosListaBase):
    modelo = AsistenteGeneral
    tipo = "general"
    campos_texto = ("nombres", "apellido_paterno", "apellido_materno")


class EspecialesListView(RegistrosListaBase):
    modelo = UsuarioEspecial
    tipo = "especial"
    campos_texto = ("nombres", "apellido_paterno", "apellido_materno", "correo")

    def fila(self, r):
        return {**super().fila(r), "correo": r.correo}


class ReemitirEnlaceView(SinCacheMixin, APIView):
    permission_classes = [requiere("gestionar_asistentes")]
    MODELOS = {"general": AsistenteGeneral, "especial": UsuarioEspecial}

    def post(self, request, tipo, id):
        modelo = self.MODELOS.get(tipo)
        if modelo is None:
            raise Http404
        try:
            registro = modelo.objects.get(pk=id)
        except modelo.DoesNotExist:
            raise Http404
        claro, hash_ = nuevo_token()
        registro.token_hash = hash_
        registro.save(update_fields=["token_hash"])
        registrar(request, "reemitir_enlace", objeto=registro.folio)
        return Response({
            "token": claro,
            "url_privada": f"{settings.URL_PUBLICA_FRONTEND}/mi-asiento/{claro}",
        })
