from rest_framework import serializers

from apps.catalogos.models import ISO_MEXICO, Estado, Municipio, Pais


def validar_estado(pais, estado):
    """Regla de procedencia compartida: Mexico exige estado de ese pais; otro pais no lleva estado."""
    if pais.iso2 == ISO_MEXICO:
        if estado is None:
            raise serializers.ValidationError({"estado": "Selecciona tu estado."})
        if estado.pais_id != pais.pk:
            raise serializers.ValidationError({"estado": "El estado no pertenece al país."})
    elif estado is not None:
        raise serializers.ValidationError({"estado": "Solo aplica para personas de México."})


class RegistroGeneralSerializer(serializers.Serializer):
    nombres = serializers.CharField(max_length=120, trim_whitespace=True)
    apellido_paterno = serializers.CharField(max_length=120, trim_whitespace=True)
    apellido_materno = serializers.CharField(max_length=120, trim_whitespace=True)
    pais = serializers.PrimaryKeyRelatedField(queryset=Pais.objects.all())
    estado = serializers.PrimaryKeyRelatedField(queryset=Estado.objects.all(), required=False,
                                                allow_null=True)
    municipio = serializers.PrimaryKeyRelatedField(queryset=Municipio.objects.all(),
                                                   required=False, allow_null=True)

    def validate(self, datos):
        pais, estado, municipio = datos["pais"], datos.get("estado"), datos.get("municipio")
        validar_estado(pais, estado)
        if pais.iso2 == ISO_MEXICO:
            if municipio is None:
                raise serializers.ValidationError({"municipio": "Selecciona tu municipio."})
            if municipio.estado_id != estado.pk:
                raise serializers.ValidationError(
                    {"municipio": "El municipio no pertenece al estado."})
        elif municipio is not None:
            raise serializers.ValidationError(
                {"municipio": "Solo aplica para personas de México."})
        datos["estado"], datos["municipio"] = estado, municipio
        return datos


class RegistroEspecialSerializer(serializers.Serializer):
    nombre_completo = serializers.CharField(max_length=160, trim_whitespace=True)
    correo = serializers.EmailField(max_length=254)
    pais = serializers.PrimaryKeyRelatedField(queryset=Pais.objects.all())
    estado = serializers.PrimaryKeyRelatedField(queryset=Estado.objects.all(), required=False,
                                                allow_null=True)

    def validate(self, datos):
        estado = datos.get("estado")
        validar_estado(datos["pais"], estado)
        datos["estado"] = estado
        return datos
