from django.db import IntegrityError, transaction
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from .models import Vehiculo
from .serializers import VehiculoSerializer


def _duplicado():
    return Response({"codigo": "duplicado", "detalle": "Estas placas ya están registradas."},
                    status=status.HTTP_409_CONFLICT)


class VehiculoRegistroView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "registro"
    serializer_class = VehiculoSerializer

    def post(self, request):
        serializer = VehiculoSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        datos = serializer.validated_data
        if Vehiculo.objects.filter(placas=datos["placas"]).exists():
            return _duplicado()
        vehiculo = None
        try:
            with transaction.atomic():
                vehiculo = Vehiculo(**datos)
                vehiculo.save()
        except IntegrityError:
            if vehiculo.foto:
                vehiculo.foto.delete(save=False)
            return _duplicado()
        respuesta = Response({"placas": vehiculo.placas, "propietario": vehiculo.propietario},
                             status=status.HTTP_201_CREATED)
        respuesta["Cache-Control"] = "no-store"
        return respuesta
