from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import BLOQUES, FILAS, SILLAS_POR_BLOQUE, Asiento
from .serializers import AsientoPlanoSerializer


class PlanoView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request):
        cuerpo = {
            "bloques": list(BLOQUES),
            "filas": FILAS,
            "sillas_por_bloque": SILLAS_POR_BLOQUE,
            "asientos": AsientoPlanoSerializer(Asiento.objects.all(), many=True).data,
        }
        respuesta = Response(cuerpo)
        respuesta["Cache-Control"] = "public, max-age=3600"
        return respuesta
