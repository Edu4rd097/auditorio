from django.urls import path

from . import views

urlpatterns = [
    path("catalogos/paises/", views.PaisListView.as_view(), name="catalogos-paises"),
    path("catalogos/estados/", views.EstadoListView.as_view(), name="catalogos-estados"),
    path(
        "catalogos/estados/<int:estado_id>/municipios/",
        views.MunicipioListView.as_view(),
        name="catalogos-municipios",
    ),
]
