from django.urls import path

from . import admin_views

urlpatterns = [
    path("asientos/", admin_views.AsientosAdminView.as_view(), name="admin-asientos"),
    path("registros/generales/", admin_views.GeneralesListView.as_view(),
         name="admin-registros-generales"),
    path("registros/especiales/", admin_views.EspecialesListView.as_view(),
         name="admin-registros-especiales"),
    path("registros/<str:tipo>/<int:id>/reemitir-enlace/", admin_views.ReemitirEnlaceView.as_view(),
         name="admin-reemitir-enlace"),
]
