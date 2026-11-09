from django.contrib.auth import authenticate, login, logout
from django.middleware.csrf import get_token
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_protect
from rest_framework.authentication import SessionAuthentication
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from apps.auditoria.services import registrar

from .permisos import TODOS


def cuerpo_yo(user):
    if user.is_superuser:
        permisos = sorted(TODOS)
        rol = "Administrador General"
    else:
        prefijo = "cuentas."
        permisos = sorted(p[len(prefijo):] for p in user.get_all_permissions() if p.startswith(prefijo))
        grupo = user.groups.order_by("name").first()
        rol = grupo.name if grupo else ""
    return {"usuario": user.get_username(), "rol": rol, "permisos": permisos}


class CsrfView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def get(self, request):
        get_token(request)  # fuerza la cookie XSRF-TOKEN
        return Response({"detalle": "ok"})


@method_decorator(csrf_protect, name="dispatch")  # DRF no exige CSRF a anonimos: se exige aqui
class LoginView(APIView):
    authentication_classes = [SessionAuthentication]
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"

    def post(self, request):
        datos = request.data
        if not hasattr(datos, "get"):
            return Response({"detalle": "Solicitud no válida."}, status=400)
        usuario = str(datos.get("usuario", ""))
        contrasena = str(datos.get("contrasena", ""))
        user = authenticate(request, username=usuario, password=contrasena)
        if user is None or not user.is_active:
            registrar(request, "login_fallido", detalle={"usuario": usuario[:150]})
            return Response({"detalle": "Usuario o contraseña incorrectos."}, status=400)
        login(request, user)
        request.user = user
        registrar(request, "login", user.get_username())
        return Response(cuerpo_yo(user))


class LogoutView(APIView):
    authentication_classes = [SessionAuthentication]
    permission_classes = [IsAuthenticated]

    def post(self, request):
        registrar(request, "logout", request.user.get_username())
        logout(request)
        return Response(status=204)


class YoView(APIView):
    authentication_classes = [SessionAuthentication]
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(cuerpo_yo(request.user))
