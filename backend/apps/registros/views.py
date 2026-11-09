from django.conf import settings
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from apps.auditorio.serializers import datos_asiento

from .correo import programar_confirmacion
from .models import AsistenteGeneral
from .serializers import RegistroEspecialSerializer, RegistroGeneralSerializer
from .services import (
    AsignacionOcupada,
    CupoLleno,
    RegistroDuplicado,
    registrar_especial,
    registrar_general,
)


def datos_registro(registro):
    """Datos publicos de un registro (los que ve su titular)."""
    return {
        "folio": registro.folio,
        "nombre_completo": registro.nombre_completo,
        "tipo": "GENERAL" if isinstance(registro, AsistenteGeneral) else "ESPECIAL",
        "asiento": datos_asiento(registro.asiento),
    }


def respuesta_registro(registro, token):
    """Cuerpo de respuesta de un alta; el token en claro solo se entrega aqui."""
    return {
        **datos_registro(registro),
        "token": token,
        "url_privada": f"{settings.URL_PUBLICA_FRONTEND}/mi-asiento/{token}",
    }


def _error(codigo, detalle, http):
    return Response({"codigo": codigo, "detalle": detalle}, status=http)


class RegistroBaseView(APIView):
    """Alta publica: valida, registra, traduce errores de negocio y responde sin cache."""

    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "registro"
    serializer_class = None

    def registrar(self, datos):
        raise NotImplementedError

    def despues_de_registrar(self, registro, token):
        """Gancho posterior al alta (por ejemplo, enviar correo)."""

    def post(self, request):
        serializer = self.serializer_class(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            registro, token = self.registrar(serializer.validated_data)
        except RegistroDuplicado:
            return _error("duplicado", "Ya existe un registro con estos datos.",
                          status.HTTP_409_CONFLICT)
        except CupoLleno:
            return _error("cupo_lleno", "Ya no hay asientos disponibles.",
                          status.HTTP_409_CONFLICT)
        except AsignacionOcupada:
            return _error("reintentar", "Hay muchos registros en este momento. Intenta de nuevo.",
                          status.HTTP_503_SERVICE_UNAVAILABLE)
        self.despues_de_registrar(registro, token)
        respuesta = Response(respuesta_registro(registro, token), status=status.HTTP_201_CREATED)
        respuesta["Cache-Control"] = "no-store"
        return respuesta


class RegistroGeneralView(RegistroBaseView):
    serializer_class = RegistroGeneralSerializer

    def registrar(self, datos):
        return registrar_general(datos)


class RegistroEspecialView(RegistroBaseView):
    serializer_class = RegistroEspecialSerializer

    def registrar(self, datos):
        return registrar_especial(datos)

    def despues_de_registrar(self, registro, token):
        programar_confirmacion(registro, token)
