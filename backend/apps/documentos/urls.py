from django.urls import path

from .views import PulserasView

urlpatterns = [
    path("pulseras.pdf", PulserasView.as_view(), name="pulseras"),
]
