from django.conf import settings
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from apps.auditorio.serializers import datos_asiento

from .serializers import RegistroGeneralSerializer
from .services import AsignacionOcupada, CupoLleno, RegistroDuplicado, registrar_general


def respuesta_registro(registro, token):
    """Cuerpo de respuesta de un alta; el token en claro solo se entrega aqui."""
    return {
        "folio": registro.folio,
        "nombre_completo": registro.nombre_completo,
        "tipo": "GENERAL",
        "asiento": datos_asiento(registro.asiento),
        "token": token,
        "url_privada": f"{settings.URL_PUBLICA_FRONTEND}/mi-asiento/{token}",
    }


def _error(codigo, detalle, http):
    return Response({"codigo": codigo, "detalle": detalle}, status=http)


class RegistroGeneralView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "registro"

    def post(self, request):
        serializer = RegistroGeneralSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            registro, token = registrar_general(serializer.validated_data)
        except RegistroDuplicado:
            return _error("duplicado", "Ya existe un registro con estos datos.",
                          status.HTTP_409_CONFLICT)
        except CupoLleno:
            return _error("cupo_lleno", "Ya no hay asientos disponibles.",
                          status.HTTP_409_CONFLICT)
        except AsignacionOcupada:
            return _error("reintentar", "Hay muchos registros en este momento. Intenta de nuevo.",
                          status.HTTP_503_SERVICE_UNAVAILABLE)
        return Response(respuesta_registro(registro, token), status=status.HTTP_201_CREATED)
