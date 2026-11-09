from django.urls import path

from .views import CsrfView, LoginView, LogoutView, YoView

urlpatterns = [
    path("csrf/", CsrfView.as_view(), name="auth-csrf"),
    path("login/", LoginView.as_view(), name="auth-login"),
    path("logout/", LogoutView.as_view(), name="auth-logout"),
    path("yo/", YoView.as_view(), name="auth-yo"),
]
