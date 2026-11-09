from django.http import HttpResponse
from django.urls import register_converter
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from apps.documentos.comprobante import generar_comprobante

from .models import AsistenteGeneral, UsuarioEspecial
from .utils import hash_token
from .views import datos_registro


class TokenConverter:
    """Token urlsafe (A-Z a-z 0-9 - _) de 20 a 100 caracteres."""
    regex = r"[A-Za-z0-9_-]{20,100}"

    def to_python(self, value):
        return value

    def to_url(self, value):
        return value


register_converter(TokenConverter, "token")


def buscar_por_token(token):
    """Busca por hash en ambos modelos; nunca por el token en claro."""
    h = hash_token(token)
    for modelo in (AsistenteGeneral, UsuarioEspecial):
        registro = modelo.objects.select_related("asiento").filter(token_hash=h).first()
        if registro:
            return registro
    return None


def _no_encontrado():
    respuesta = Response({"detalle": "No encontrado"}, status=404)
    respuesta["Cache-Control"] = "no-store"
    return respuesta


class MiAsientoBaseView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "mi_asiento"


class MiAsientoView(MiAsientoBaseView):
    def get(self, request, token):
        registro = buscar_por_token(token)
        if registro is None:
            return _no_encontrado()
        respuesta = Response(datos_registro(registro))
        respuesta["Cache-Control"] = "no-store"
        return respuesta


class ComprobanteView(MiAsientoBaseView):
    def get(self, request, token):
        registro = buscar_por_token(token)
        if registro is None:
            return _no_encontrado()
        respuesta = HttpResponse(generar_comprobante(registro, token), content_type="application/pdf")
        respuesta["Content-Disposition"] = f'attachment; filename="comprobante-{registro.folio}.pdf"'
        respuesta["Cache-Control"] = "no-store"
        return respuesta
