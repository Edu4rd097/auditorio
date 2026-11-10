from django.db.models import Case, IntegerField, Value, When
from rest_framework import generics
from rest_framework.permissions import AllowAny

from .models import ISO_MEXICO, Estado, Pais
from .serializers import EstadoSerializer, PaisSerializer


class PaisListView(generics.ListAPIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    pagination_class = None
    serializer_class = PaisSerializer

    def get_queryset(self):
        return Pais.objects.annotate(
            _orden=Case(
                When(iso2=ISO_MEXICO, then=Value(0)),
                default=Value(1),
                output_field=IntegerField(),
            )
        ).order_by("_orden", "nombre")


class EstadoListView(generics.ListAPIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    pagination_class = None
    serializer_class = EstadoSerializer
    queryset = Estado.objects.filter(pais__iso2=ISO_MEXICO).order_by("nombre")
