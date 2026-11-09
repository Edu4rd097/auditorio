class SinCacheMixin:
    """Los datos administrativos son privados: ninguna respuesta se guarda en cache."""

    def finalize_response(self, request, response, *args, **kwargs):
        response = super().finalize_response(request, response, *args, **kwargs)
        response["Cache-Control"] = "no-store"
        return response
