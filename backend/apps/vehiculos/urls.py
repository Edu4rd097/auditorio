from django.urls import path

from . import views

urlpatterns = [
    path("", views.VehiculoRegistroView.as_view(), name="vehiculo-registro"),
]
