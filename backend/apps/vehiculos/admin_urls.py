from django.urls import path

from . import admin_views

urlpatterns = [
    path("vehiculos/", admin_views.VehiculosAdminView.as_view(), name="admin-vehiculos"),
    path("vehiculos/<int:id>/foto/", admin_views.VehiculoFotoView.as_view(), name="admin-vehiculo-foto"),
]
