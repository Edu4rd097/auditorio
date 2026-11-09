from django.urls import path

from . import mi_asiento, views

urlpatterns = [
    path("registros/general/", views.RegistroGeneralView.as_view(), name="registro-general"),
    path("registros/especial/", views.RegistroEspecialView.as_view(), name="registro-especial"),
    path("mi-asiento/<str:token>/", mi_asiento.MiAsientoView.as_view(), name="mi-asiento"),
    path("mi-asiento/<str:token>/comprobante.pdf", mi_asiento.ComprobanteView.as_view(),
         name="mi-asiento-comprobante"),
]
