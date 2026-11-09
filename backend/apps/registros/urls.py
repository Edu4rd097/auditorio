from django.urls import path

from . import views

urlpatterns = [
    path("registros/general/", views.RegistroGeneralView.as_view(), name="registro-general"),
    path("registros/especial/", views.RegistroEspecialView.as_view(), name="registro-especial"),
]
