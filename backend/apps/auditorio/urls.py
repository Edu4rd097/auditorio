from django.urls import path

from . import views

urlpatterns = [
    path("auditorio/plano/", views.PlanoView.as_view(), name="auditorio-plano"),
]
