from django.http import HttpResponse, JsonResponse
from rest_framework.views import APIView

from apps.auditoria.services import registrar
from apps.cuentas.mixins import SinCacheMixin
from apps.cuentas.permisos import requiere
from apps.registros.models import AsistenteGeneral, UsuarioEspecial

from .pulseras import generar_pulseras

MAX_FOLIOS = 500
TIPOS = ("general", "especial", "todos")


class PulserasView(SinCacheMixin, APIView):
    permission_classes = [requiere("generar_pulseras")]

    def get(self, request):
        tipo = request.query_params.get("tipo", "todos").strip().lower()
        if tipo not in TIPOS:
            return JsonResponse({"detalle": "El tipo debe ser general, especial o todos."}, status=400)

        crudo = request.query_params.get("folios", "")
        folios = [f.strip().upper() for f in crudo.split(",") if f.strip()]
        if len(folios) > MAX_FOLIOS:
            return JsonResponse(
                {"detalle": f"Se permiten como máximo {MAX_FOLIOS} folios."}, status=400)

        modelos = []
        if folios or tipo in ("general", "todos"):
            modelos.append(AsistenteGeneral)
        if folios or tipo in ("especial", "todos"):
            modelos.append(UsuarioEspecial)
        registros = []
        for modelo in modelos:
            consulta = modelo.objects.select_related("asiento")
            if folios:
                consulta = consulta.filter(folio__in=folios)
            registros.extend(consulta)
        registros.sort(key=lambda r: r.asiento.numero)

        if not registros:
            return JsonResponse({"detalle": "No hay registros para generar pulseras."}, status=404)

        registrar(request, "generar_pulseras",
                  detalle={"tipo": tipo, "cantidad": len(registros)})
        respuesta = HttpResponse(generar_pulseras(registros), content_type="application/pdf")
        respuesta["Content-Disposition"] = 'attachment; filename="pulseras.pdf"'
        return respuesta
